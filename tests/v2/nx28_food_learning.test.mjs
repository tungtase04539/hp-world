import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {withTestDOM,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
import {mountJournal} from '../../js/v2/so_view.js';
import {setup,memoryStorage,realContent} from './fixtures/nx28/real.mjs';
import {teaInputs,dispatchKey} from './fixtures/nx28/controls.mjs';
import {canSellFood} from '../../js/shared/v2/jobs/food/recipes.js';
import {checkFoodEvents,FOOD_EVENT_LIMITS} from '../../js/shared/v2/jobs/food/common.js';
import {gameTime,gameHourFloat,V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {emit} from '../../js/gamehooks.js';
import {readSoMarks,importSoMarks,SO_KEY,IMPORT_KEY} from '../../js/v2/so_import.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloSo} from '../../js/v2/solo/so.js';

const KEY='v2.i1.food.learning.v1',FOOD_KEY='v2.food.solo',ROOT='hp3d.v2.solo.v1';
const ok=result=>{assert.equal(result?.ok,true,JSON.stringify(result));return result;};
const bad=(result,code)=>{assert.equal(result?.ok,false,JSON.stringify(result));if(code)assert.equal(result.code??result.error,code,JSON.stringify(result));return result;};
const journal=f=>f.store.get(KEY);
const evidence=(name,value)=>{
 if(!process.env.NX28_EVIDENCE_DIR)return;
 fs.mkdirSync(process.env.NX28_EVIDENCE_DIR,{recursive:true});
 fs.writeFileSync(path.join(process.env.NX28_EVIDENCE_DIR,name+'.json'),JSON.stringify(value,null,2)+'\n');
};
async function tasted(f){
 const l=f.jobs.foodLearning;assert.ok(l?.enabled,'NX28 missing learning service');ok(await l.ready);
 ok(await l.find(f.foodId));f.advance(1);ok(await l.taste(f.foodId));f.place(f.food.teacher);return l;
}
async function started(f){const learning=await tasted(f),lesson=ok(await learning.startLesson(f.foodId));return {learning,lesson};}
function mounted(f,doc,lesson){
 const root=doc.createElement('section');doc.body.append(root);
 const handle=ok(f.jobs.foodLearning.mountLesson(root,lesson.lessonId));return {root,handle};
}
function play(f,root,lesson,inputs=teaInputs(lesson.task)){
 for(const input of inputs){f.setTime(lesson.startedAtMs+input.atMs);emit('frame',0,0,f.game);dispatchKey(root,input);}
 emit('frame',0,0,f.game);return f.jobs.foodLearning.lesson(lesson.lessonId);
}
async function reload(f,doc,options={}){
 const storage=f.storage,atMs=f.now()+1,foodId=f.foodId;f.dispose();
 return setup({doc,storage,atMs,foodId,...options});
}

test('NX28 real Sổ offers find at the actual seller without accepting paid work',async()=>{
 await withTestDOM(async({doc,host})=>{
  const f=await setup({doc});
  let stop;
  try{
   stop=mountJournal(host,{game:f.game,lang:'vi'},{page:'am_thuc',entryId:f.food.soId},f.so);
   await turn();await turn();
   const find=host.querySelector('[data-food-learning="find"]');
   assert.ok(find,'NX28 missing enabled find action in real Sổ at actual seller');
   assert.equal(find.disabled,false);
   assert.equal(f.jobs.state().active,null,'no paid shift required');
   find.click();await f.jobs.foodLearning.whenIdle();await turn();
   assert.ok(f.so.state.entries[f.food.soId]?.stamps?.tim);
   assert.ok(host.querySelector('[data-food-learning="taste"]'));
  }finally{stop?.();f.dispose();}
 });
});

test('NX28 Provides version 1 and ID-only actions invoke the real producers',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const l=f.jobs.foodLearning;assert.ok(l?.enabled,'NX28 missing learning service');
   const source=fs.readFileSync(new URL('../../js/v2/integration/food_learning.js',import.meta.url),'utf8');
   assert.match(source,/export const FOOD_LEARNING_VERSION\s*=\s*1\b/);
   assert.match(source,/export function createFoodLearning\(/);
   assert.equal((await import('../../js/v2/integration/food_learning.js')).FOOD_LEARNING_VERSION,1);
   for(const method of ['find','taste','startLesson','finishLesson','abortLesson']){
    bad(await l[method]({foodId:f.foodId,verified:true}),'invalid_request');
    bad(await l[method](f.foodId,{time:f.now(),position:f.game.pState.pos}),'invalid_request');
    bad(await l[method](),'invalid_request');
   }
   assert.equal(f.store.get(KEY),undefined);assert.equal(f.store.get('v2.food.proofs.solo.v1'),undefined);
   ok(await l.find(f.foodId));
   assert.ok(f.store.get('v2.food.proofs.solo.v1').events[journal(f).foods[f.foodId].find.evidenceId]);
   assert.ok(f.store.get(FOOD_KEY).receipts['food:request:'+JSON.stringify(['solo',journal(f).foods[f.foodId].find.confirmId])]);
   assert.equal(f.so.api.store,f.store);assert.equal(f.needs.store,f.store);assert.equal(f.jobs.store,f.store);
  }finally{f.dispose();}
 });
});

test('NX28 full real Sổ controls learn a full recipe and canSellFood with zero wages XP or debit',async()=>{
 await withTestDOM(async({doc,host})=>{
  const f=await setup({doc});let stop;
  try{
   const other='so.cong_trinh.ct01';ok(await f.so.command({action:'import',requestId:crypto.randomUUID(),ids:[other]}));
   f.store.set('unrelated.g20',{keep:[1,2,3]});
   f.store.tx(q=>{const root=q.get(SO_KEY);root.accounts.solo.album={photos:['kept']};
    root.accounts.solo.photoClaims={photo:{intent:'kept',verdict:{pass:false}}};
    root.accounts.other={entries:{},privateNote:'kept'};root.legacyMarker='kept';q.set(SO_KEY,root);});
   const beforeRoot=f.store.get(SO_KEY);
   const wallet=f.store.get('v2.wallet'),paid=f.store.get('v2.jobs4.account.solo'),pending=f.store.get('v2.jobs4.pendingWallet');
   const unrelated=structuredClone(f.so.state.entries[other]),catalog=f.jobs.catalog;
   stop=mountJournal(host,{game:f.game,lang:'vi'},{page:'am_thuc',entryId:f.food.soId},f.so);await turn();
   for(const kind of ['find','taste','learn']){
    f.advance(1);const button=host.querySelector('[data-food-learning="'+kind+'"]');
    assert.ok(button);assert.equal(button.disabled,false,kind);assert.equal(button.style.minHeight,'44px');
    button.click();await f.jobs.foodLearning.whenIdle();await turn();
   }
   const root=doc.querySelector('[data-food-learning-lesson]');assert.ok(root,'real G4 lesson UI opened');
   const lesson=ok(f.jobs.foodLearning.lesson(journal(f).lesson.lessonId));
   assert.equal(lesson.task.mode,'lesson');assert.equal(lesson.task.role,null);assert.equal(lesson.task.orders[0].fullRecipe,true);
   const before=play(f,root,lesson);assert.equal(checkFoodEvents(before.events,lesson.task).ok,true);
   assert.equal(before.events.length,10);assert.ok(before.events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
   assert.equal(f.so.state.entries[f.food.soId].stamps.hoc,undefined,'full input alone does not finish');
   const finish=root.querySelector('[data-food-learning="finish"]');assert.equal(finish.disabled,false);finish.click();await f.jobs.foodLearning.whenIdle();await turn();
   assert.equal(doc.querySelector('[data-food-learning-lesson]'),null);
   assert.equal(canSellFood(catalog,f.so.state,f.foodId),true);
   assert.equal(host.querySelector('[data-food-learning="learned"]').hidden,false);
   assert.ok(doc.activeElement?.closest?.('.so16-food-learning'),'focus returns to the current Sổ detail after its committed refresh');
   assert.equal(doc.activeElement.hidden,false);assert.notEqual(doc.activeElement.disabled,true);
   assert.deepEqual(f.so.state.entries[other],unrelated);assert.deepEqual(f.store.get('unrelated.g20'),{keep:[1,2,3]});
   const afterRoot=f.store.get(SO_KEY),expectedRoot=structuredClone(beforeRoot);
   expectedRoot.accounts.solo.entries[f.food.soId]=structuredClone(f.so.state.entries[f.food.soId]);
   for(const [id,receipt]of Object.entries(beforeRoot.accounts.solo.receipts))assert.deepEqual(afterRoot.accounts.solo.receipts[id],receipt);
   // The real refresh/import bridge can append its own G16 import receipts.
   expectedRoot.accounts.solo.receipts=afterRoot.accounts.solo.receipts;
   assert.deepEqual(afterRoot,expectedRoot,'album, photo claims, other accounts and root metadata survive the learning consumer');
   assert.deepEqual(f.store.get('v2.wallet'),wallet);assert.deepEqual(f.store.get('v2.jobs4.account.solo'),paid);
   assert.deepEqual(f.store.get('v2.jobs4.pendingWallet'),pending);
   assert.equal(f.jobs.state().active,null);assert.equal(f.jobs.foodLearning.busy(),false);
   const foodWrites=f.calls.filter(c=>c.op==='set'&&c.key===FOOD_KEY);
   for(const write of f.calls.filter(c=>c.op==='set'&&c.key===SO_KEY&&c.value.accounts.solo.entries[f.food.soId]?.stamps)){
    // Imports are separate G16 transactions; each actual new recipe stamp has
    // its G4 request receipt in the exact same synchronous q/transaction.
    if(foodWrites.some(c=>c.txId===write.txId))assert.equal(write.depth,1);
   }
   const stampTxs=new Set(foodWrites.filter(c=>c.value.receipts&&Object.values(c.value.receipts).some(r=>r.kind==='request')).map(c=>c.txId));
   assert.equal(f.calls.filter(c=>c.op==='set'&&c.key===SO_KEY&&stampTxs.has(c.txId)).length,3);
   assert.equal(new Set(f.storage.writes.filter(k=>k.startsWith('hp3d.v2.solo'))).size,1);
   evidence('real-flow',{lesson,events:before.events,journal:journal(f),so:f.so.state,food:f.store.get(FOOD_KEY),durable:JSON.parse(f.storage.getItem(ROOT))});
  }finally{stop?.();f.dispose();}
 });
});

test('NX28 find and taste reload replay their saved IDs without new proofs needs effects or stamps',async()=>{
 await withTestDOM(async({doc})=>{
  let f=await setup({doc});try{
   ok(await f.jobs.foodLearning.find(f.foodId));const find=journal(f).foods[f.foodId].find,stamp=f.so.state.entries[f.food.soId].stamps.tim;
   f=await reload(f,doc);ok(await f.jobs.foodLearning.find(f.foodId));
   assert.deepEqual(journal(f).foods[f.foodId].find,find);assert.equal(f.so.state.entries[f.food.soId].stamps.tim,stamp);
   ok(await f.jobs.foodLearning.taste(f.foodId));const taste=journal(f).foods[f.foodId].taste,receipt=f.store.get('v2needs:solo:receipt:'+taste.consumptionId);
   f=await reload(f,doc);ok(await f.jobs.foodLearning.taste(f.foodId));
   assert.deepEqual(journal(f).foods[f.foodId].taste,taste);assert.deepEqual(f.store.get('v2needs:solo:receipt:'+taste.consumptionId),receipt);
   assert.equal(Object.keys(f.store.get('v2.food.proofs.solo.v1').events).length,2);
   assert.equal(f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length,0);
  }finally{f.dispose();}
 });
});

test('NX28 interrupted confirm after a committed G10 consume resumes the exact saved receipt',async()=>{
 await withTestDOM(async({doc})=>{
  const control={};let f=await setup({doc,control});try{
   ok(await f.jobs.foodLearning.find(f.foodId));
   let crashed=false;
   control.beforeSet=(key,value)=>{
    if(!crashed&&key===FOOD_KEY&&Object.values(value.receipts).some(r=>r.fingerprint?.includes('"stage":"taste"'))){crashed=true;throw Error('interrupt_confirm');}
   };
   bad(await f.jobs.foodLearning.taste(f.foodId),'unavailable');assert.equal(crashed,true);
   const op=journal(f).foods[f.foodId].taste,receipt=f.store.get('v2needs:solo:receipt:'+op.consumptionId);
   assert.ok(receipt);assert.equal(receipt.intent.tasty,false);assert.equal(f.so.state.entries[f.food.soId].stamps.nem,undefined);
   const durable=JSON.parse(f.storage.getItem(ROOT));assert.equal(durable.data[SO_KEY].accounts.solo.entries[f.food.soId].stamps.nem,undefined);
   f=await reload(f,doc);ok(await f.jobs.foodLearning.taste(f.foodId));
   assert.equal(journal(f).foods[f.foodId].taste.consumptionId,op.consumptionId);
   assert.equal(journal(f).foods[f.foodId].taste.confirmId,op.confirmId);
   assert.deepEqual(f.store.get('v2needs:solo:receipt:'+op.consumptionId),receipt);
   assert.equal(f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length,0);
   assert.ok(f.so.state.entries[f.food.soId].stamps.nem);
   evidence('consume-interruption',{op,receipt,journal:journal(f),durable:JSON.parse(f.storage.getItem(ROOT))});
  }finally{f.dispose();}
 });
});

test('NX28 a lost reply immediately after consume commit also survives a new store instance',async()=>{
 await withTestDOM(async({doc})=>{
  const control={};let f=await setup({doc,control});try{
   ok(await f.jobs.foodLearning.find(f.foodId));let interrupted=false;
   control.afterCommit=(_result,writes)=>{if(!interrupted&&writes.some(c=>c.key.startsWith('v2needs:solo:receipt:'))){interrupted=true;throw Error('lost_consume_reply');}};
   bad(await f.jobs.foodLearning.taste(f.foodId),'unavailable');assert.equal(interrupted,true);
   const op=journal(f).foods[f.foodId].taste;assert.equal(op.consumed,false);
   const receipt=f.store.get('v2needs:solo:receipt:'+op.consumptionId);assert.ok(receipt);
   f=await reload(f,doc);ok(await f.jobs.foodLearning.taste(f.foodId));
   assert.deepEqual(f.store.get('v2needs:solo:receipt:'+op.consumptionId),receipt);
   assert.equal(f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length,0);
  }finally{f.dispose();}
 });
});

test('NX28 committed finish with a lost reply replays the exact submission after reload',async()=>{
 await withTestDOM(async({doc})=>{
  const control={};let f=await setup({doc,control});try{
   const {learning,lesson}=await started(f),{root}=mounted(f,doc,lesson);play(f,root,lesson);
   let interrupted=false;
   control.afterCommit=result=>{
    if(!interrupted&&result?.lessonId===lesson.lessonId&&!result.task&&result?.state?.entries[f.food.soId]?.stamps?.hoc){interrupted=true;throw Error('lost_finish_reply');}
   };
   bad(await learning.finishLesson(lesson.lessonId),'unavailable');assert.equal(interrupted,true);
   const submission=journal(f).lesson.submission,rec=f.store.get(FOOD_KEY).receipts['food:lesson:'+JSON.stringify(['solo',lesson.lessonId])];
   assert.equal(rec.finished,true);assert.equal(rec.eventsBytes,JSON.stringify(submission.events));
   assert.equal(journal(f).lesson.status,'submitting');
   assert.equal(root.children.length,0,'pending submission releases the real controls');
   assert.equal(f.modals.size,0);
   f=await reload(f,doc);const before=f.store.get(SO_KEY).accounts.solo.entries[f.food.soId].stamps;
   const result=ok(await f.jobs.foodLearning.finishLesson(lesson.lessonId));assert.equal(result.replayed,true);
   assert.deepEqual(journal(f).lesson.submission,submission);assert.deepEqual(f.so.state.entries[f.food.soId].stamps,before);
   assert.equal(f.calls.filter(c=>c.op==='set'&&c.key===FOOD_KEY).length,0);
   assert.equal(f.store.get('v2.wallet'),undefined);assert.equal(f.store.get('v2.jobs4.account.solo'),undefined);
   evidence('finish-interruption',{submission,record:rec,result,so:f.so.state});
  }finally{f.dispose();}
 });
});

test('NX28 delayed mount uses the committed start and each frame overrides the main camera until close',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const {learning,lesson}=await started(f),stored=f.store.get(FOOD_KEY),camera=f.game.camera,mask=camera.layers.mask;
   f.game.renderer.info.render={calls:2000,triangles:2000000};
   f.advance(5000);const {root}=mounted(f,doc,lesson);
   assert.notEqual(camera.layers.mask,mask,'owned lesson layer excludes the city from the work room');
   assert.equal(f.game.scene.getObjectByName('food-learning-stage').children.some(o=>o.name==='food-presentation'),true);
   assert.equal(learning.lesson(lesson.lessonId).startedAtMs,lesson.startedAtMs);
   assert.deepEqual(f.store.get(FOOD_KEY),stored,'mount never changes/retimes the committed task');
   camera.position.set(888,999,777);emit('frame',0,0,f.game);assert.notEqual(camera.position.x,888);
   camera.position.set(888,999,777);emit('frame',0,0,f.game);assert.notEqual(camera.position.x,888,'second same-time frame also owns camera');
   play(f,root,lesson);ok(await learning.finishLesson(lesson.lessonId));
   camera.position.set(888,999,777);emit('frame',0,0,f.game);assert.equal(camera.position.x,888,'camera hook removed');
   assert.equal(f.modals.size,0);
   assert.equal(camera.layers.mask,mask);assert.equal(f.game.scene.getObjectByName('food-learning-stage'),undefined);
  }finally{f.dispose();}
 });
});

test('NX28 abort and blur preserve G4 hold cancellation and never complete a lesson',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const {learning,lesson}=await started(f),{root}=mounted(f,doc,lesson),step=lesson.task.params.plan[0];
   f.setTime(lesson.startedAtMs+step.startAtMs);emit('frame');dispatchKey(root,{type:'keydown',code:'Space'});
   f.advance(130);doc.defaultView.dispatchEvent(new Event('blur'));
   assert.equal(learning.lesson(lesson.lessonId).events.at(-1).kind,'cancel');
   f.advance(130);dispatchKey(root,{type:'keydown',code:'Space'});f.advance(130);
   ok(await learning.abortLesson(lesson.lessonId));
   assert.equal(journal(f).lesson.status,'abandoned');assert.equal(f.so.state.entries[f.food.soId].stamps.hoc,undefined);
   bad(await learning.finishLesson(lesson.lessonId),'lesson_abandoned');assert.equal(f.modals.size,0);
   const next=ok(await learning.startLesson(f.foodId));assert.notEqual(next.lessonId,lesson.lessonId);assert.ok(next.startedAtMs>lesson.startedAtMs);
  }finally{f.dispose();}
 });
});

test('NX28 G4 keyboard events remain inside the lesson root and release on abort',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const {learning,lesson}=await started(f),{root}=mounted(f,doc,lesson),observed=[];
   const probe=event=>observed.push({type:event.type,code:event.code,contained:event.cancelBubble});
   root.addEventListener('keydown',probe);root.addEventListener('keyup',probe);
   const view=play(f,root,lesson);
   assert.equal(view.events.length,10,'G4 still receives the full real recipe before containment');
   assert.ok(observed.some(e=>e.code==='KeyE'));
   assert.ok(observed.every(e=>e.contained),'world E, jump and exit must not receive lesson keys');
   ok(await learning.abortLesson(lesson.lessonId));observed.length=0;
   dispatchKey(root,{type:'keydown',code:'KeyE'});
   assert.equal(observed[0].contained,false,'the owned key boundary is removed on abort');
  }finally{f.dispose();}
 });
});

test('NX28 G4 teacher presence is checked on both start and explicit finish',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const learning=await tasted(f),position={...f.game.pState.pos};
   f.game.pState.pos.x+=4.001;bad(await learning.startLesson(f.foodId),'teacher_absent');
   assert.equal(Object.values(f.store.get(FOOD_KEY).receipts).filter(r=>r.kind==='lesson').length,0);
   Object.assign(f.game.pState.pos,position);
   const lesson=ok(await learning.startLesson(f.foodId)),{root}=mounted(f,doc,lesson);play(f,root,lesson);
   f.game.pState.pos.x+=4.001;bad(await learning.finishLesson(lesson.lessonId),'teacher_absent');
   assert.equal(f.so.state.entries[f.food.soId].stamps.hoc,undefined);
   assert.equal(journal(f).lesson.status,'active');const firstRequest=journal(f).nextSerial;
   Object.assign(f.game.pState.pos,position);ok(await learning.finishLesson(lesson.lessonId));
   assert.equal(canSellFood(f.jobs.catalog,f.so.state,f.foodId),true);assert.ok(journal(f).nextSerial>firstRequest);
  }finally{f.dispose();}
 });
});

test('NX28 active reload explicitly abandons the original log and creates a new request without retiming',async()=>{
 await withTestDOM(async({doc})=>{
  let f=await setup({doc});try{
   const {lesson}=await started(f),{root}=mounted(f,doc,lesson);play(f,root,lesson,teaInputs(lesson.task).slice(0,2));
   const old=structuredClone(f.store.get(FOOD_KEY).receipts['food:lesson:'+JSON.stringify(['solo',lesson.lessonId])]),request=journal(f).lesson.startId;
   f=await reload(f,doc);assert.equal(journal(f).lesson.status,'abandoned');
   bad(await f.jobs.foodLearning.finishLesson(lesson.lessonId),'lesson_abandoned');
   f.place(f.food.teacher);const next=ok(await f.jobs.foodLearning.startLesson(f.foodId));
   assert.notEqual(journal(f).lesson.startId,request);assert.notEqual(next.lessonId,lesson.lessonId);
   assert.deepEqual(f.store.get(FOOD_KEY).receipts['food:lesson:'+JSON.stringify(['solo',lesson.lessonId])],old);
  }finally{f.dispose();}
 });
});

test('NX28 paid adapters runners tour and ship refuse a lesson owner; accepted paid work refuses lesson start',async()=>{
 await withTestDOM(async({doc})=>{
  let f=await setup({doc});try{
   const learning=await tasted(f),offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='hoa_tieu');assert.equal(offer.available,true);
   const idle=f.jobs.runner('hoa_tieu');
   ok(await learning.startLesson(f.foodId));
   await assert.rejects(f.jobs.transport.accept({taskId:offer.taskId,reqId:1}),/lesson_busy/);
   assert.throws(()=>f.jobs.solo.accept('solo',{taskId:offer.taskId,reqId:2}),/lesson_busy/);
   assert.throws(()=>f.jobs.runner('hoa_tieu'),/lesson_busy/);
   await assert.rejects(idle.start(offer,{root:doc.createElement('section')}),/lesson_busy/,'runner created before lesson must recheck on start');
   assert.throws(()=>f.jobs.mountShip(doc.createElement('section')),/lesson_busy/);
   assert.throws(()=>f.jobs.tour.create({role:'huong_dan',reqId:'lesson-tour'}),/lesson_busy/);
   assert.throws(()=>f.jobs.ship.create({role:'ra_hieu',reqId:'lesson-ship'}),/lesson_busy/);
   ok(await learning.abortLesson(journal(f).lesson.lessonId));
   await f.jobs.transport.accept({taskId:offer.taskId,reqId:3});
   const count=Object.keys(f.store.get(FOOD_KEY).receipts).length;
   bad(await learning.startLesson(f.foodId),'work_slot_conflict');
   assert.equal(Object.keys(f.store.get(FOOD_KEY).receipts).length,count);
  }finally{f.dispose();}
 });
});

test('NX28 real hobby photo and tour lobby ownership block lessons before authority records',async()=>{
 await withTestDOM(async({doc})=>{
  for(const mode of ['hobby','photo','tour','ship-mount']){
   const f=await setup({doc});try{
    const learning=await tasted(f),before=f.store.get(FOOD_KEY);
    if(mode==='hobby')doc.body.classList.add('hobby-active');
    if(mode==='photo')f.game.photoMode={camera:f.game.camera};
    if(mode==='tour')f.jobs.tour.create({role:'huong_dan',reqId:'real-tour-lobby'});
    if(mode==='ship-mount')f.jobs.mountShip(doc.createElement('section'));
    bad(await learning.startLesson(f.foodId),'work_slot_conflict');
    assert.deepEqual(f.store.get(FOOD_KEY),before);assert.equal(journal(f).lesson,null);
   }finally{doc.body.classList.remove('hobby-active');f.dispose();}
  }
 });
});

test('NX28 failed lesson mount abandons only that attempt and releases camera/input resources',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const {learning,lesson}=await started(f),before=f.store.get(FOOD_KEY),camera=f.game.camera;
   const root=doc.createElement('section');doc.body.append(root);f.game.camera=null;
   bad(learning.mountLesson(root,lesson.lessonId),'food_presentation_ports_required');
   assert.equal(journal(f).lesson.status,'abandoned');assert.equal(learning.busy(),false);assert.equal(f.modals.size,0);
   assert.deepEqual(f.store.get(FOOD_KEY),before,'failed mount cannot mutate the committed task');
   f.game.camera=camera;const next=ok(await learning.startLesson(f.foodId));assert.notEqual(next.lessonId,lesson.lessonId);
   ok(learning.mountLesson(root,next.lessonId));ok(await learning.abortLesson(next.lessonId));
   camera.position.set(888,999,777);emit('frame',0,0,f.game);assert.equal(camera.position.x,888);assert.equal(f.modals.size,0);
  }finally{f.dispose();}
 });
});

test('NX28 double-clicks share one find taste start and finish operation',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const l=f.jobs.foodLearning;
   for(const name of ['find','taste']){
    const first=l[name](f.foodId),second=l[name](f.foodId);assert.equal(first,second);ok(await first);
   }
   const first=l.startLesson(f.foodId),second=l.startLesson(f.foodId);assert.equal(first,second);
   const lesson=ok(await first),{root}=mounted(f,doc,lesson);play(f,root,lesson);
   const a=l.finishLesson(lesson.lessonId),b=l.finishLesson(lesson.lessonId);assert.equal(a,b);ok(await a);
   assert.equal(Object.keys(f.store.get('v2.food.proofs.solo.v1').events).length,2);
   assert.equal(f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length,1);
  }finally{f.dispose();}
 });
});

test('NX28 missing wrong and reused G10 receipts fail closed without another consume',async()=>{
 await withTestDOM(async({doc})=>{
  for(const damage of ['missing','wrong-food','wrong-kind','reused']){
   const control={};const f=await setup({doc,control});try{
    ok(await f.jobs.foodLearning.find(f.foodId));let interrupted=false;
    control.beforeSet=(key,value)=>{
     if(!interrupted&&key==='v2.food.proofs.solo.v1'&&Object.values(value.events).some(e=>e.stage==='taste')){interrupted=true;throw Error('after_consume');}
    };
    bad(await f.jobs.foodLearning.taste(f.foodId));assert.equal(interrupted,true);
    const op=journal(f).foods[f.foodId].taste,key='v2needs:solo:receipt:'+op.consumptionId;
    const before=f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length;
    if(damage==='missing')f.store.set(key,null);
    else if(damage==='reused'){
     const proof=f.store.get('v2.food.proofs.solo.v1');proof.consumptions['consume:'+op.consumptionId]='another-evidence';f.store.set('v2.food.proofs.solo.v1',proof);
    }else{
     const receipt=f.store.get(key);receipt.intent[damage==='wrong-food'?'id':'kind']=damage==='wrong-food'?'banh_mi_que':'food';f.store.set(key,receipt);
    }
    const afterDamage=f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length;
    assert.ok(afterDamage>=before);bad(await f.jobs.foodLearning.taste(f.foodId),damage==='reused'?'conflict':'invalid_consumption');
    assert.equal(f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length,afterDamage);
    assert.equal(f.so.state.entries[f.food.soId].stamps.nem,undefined);
   }finally{f.dispose();}
  }
 });
});

test('NX28 journal rollback thenable quota or malformed bounds prevent consume',async()=>{
 await withTestDOM(async({doc})=>{
  for(const fault of ['throw','thenable','quota','malformed','serial']){
   const control={},f=await setup({doc,control});try{
    ok(await f.jobs.foodLearning.find(f.foodId));
    const before=f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length;
    if(fault==='throw')control.beforeSet=key=>{if(key===KEY)throw Error('journal_failure');};
    if(fault==='thenable')control.set=(key,_value,result)=>key===KEY?Promise.resolve(result):result;
    if(fault==='quota')f.storage.deny();
    if(fault==='malformed')f.store.set(KEY,{version:1,nextSerial:1,foods:{unrecognized:{}},lesson:null});
    if(fault==='serial'){const j=journal(f);j.nextSerial=Number.MAX_SAFE_INTEGER;f.store.set(KEY,j);}
    bad(await f.jobs.foodLearning.taste(f.foodId));
    assert.equal(f.calls.filter(c=>c.op==='set'&&c.key.startsWith('v2needs:solo:receipt:')).length,before,fault);
    assert.equal(f.so.state.entries[f.food.soId].stamps.nem,undefined,fault);
    if(fault==='thenable')assert.equal(journal(f).foods[f.foodId].taste,undefined,'thenable set rolled back');
   }finally{f.storage.deny(false);f.dispose();}
  }
 });
});

test('NX28 confirm rollback preserves the shared Sổ and emits no cached success',async()=>{
 await withTestDOM(async({doc})=>{
  for(const fault of ['rollback','thenable']){
   const control={},f=await setup({doc,control});try{
    const original=f.store.get(SO_KEY),cached=structuredClone(f.so.state),before=JSON.parse(f.storage.getItem(ROOT)).data[SO_KEY];
    if(fault==='rollback')control.beforeSet=key=>{if(key===FOOD_KEY)throw Error('receipt_rollback');};
    else control.set=(key,_value,result)=>key===SO_KEY?Promise.resolve(result):result;
    bad(await f.jobs.foodLearning.find(f.foodId),'unavailable');
    assert.deepEqual(f.so.state,cached);assert.deepEqual(f.store.get(SO_KEY),original);
    assert.deepEqual(JSON.parse(f.storage.getItem(ROOT)).data[SO_KEY],before);
    assert.equal(f.store.get(FOOD_KEY),undefined);
    delete control.beforeSet;delete control.set;ok(await f.jobs.foodLearning.find(f.foodId));
    assert.ok(f.so.state.entries[f.food.soId].stamps.tim);
   }finally{f.dispose();}
  }
 });
});

test('NX28 find and taste reject absent or off-hours sellers; visual weather and forged context do not authorize',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc,jobOptions:{context:()=>({position:{x:0,z:0},nowMs:0,verified:true,npcId:'anything'})}});try{
   const learning=f.jobs.foodLearning,realPosition={...f.game.pState.pos};
   f.game.pState.pos.x+=4.001;bad(await learning.find(f.foodId),'npc_absent');
   assert.equal(f.store.get('v2.food.proofs.solo.v1'),undefined);
   Object.assign(f.game.pState.pos,realPosition);f.game.weather={current:{state:'thunderstorm',precipitation:1},forced:'thunderstorm'};
   ok(await learning.find(f.foodId));
   assert.equal(learning.error,null,'a successful retry clears old failure feedback');
   const event=Object.values(f.store.get('v2.food.proofs.solo.v1').events)[0];assert.equal(event.raining,f.raining(event.atMs));
   f.game.pState.pos.x+=5;bad(await learning.taste(f.foodId),'npc_absent');
   assert.equal(Object.keys(JSON.parse(f.storage.getItem(ROOT)).data).some(k=>k.startsWith('v2needs:solo:receipt:')),false);
   const record=f.preflight.npc.records.find(r=>r.id==='npc.'+(f.food.seller??f.food.teacher));
   const block=record.schedule.find(b=>b.activity==='sleep');assert.ok(block);
   const day=gameTime(f.now()).day+1,at=Math.round(V2_CLOCK_EPOCH_MS+(day+(block.from+block.to)/48)*GAME_DAY_S*1000);
   f.setTime(at);const absent=f.npcAt(f.food.seller??f.food.teacher);Object.assign(f.game.pState.pos,{x:absent.x,z:absent.z});
   bad(await learning.taste(f.foodId),'npc_absent');
  }finally{f.dispose();}
 });
});

test('NX28 canonical rain moves the NPC shelter; standing at the dry anchor is not a visit',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const seller=f.food.seller??f.food.teacher;let sample;
   const start=f.now();
   for(let t=start;t<start+10*GAME_DAY_S*1000;t+=30000){
    const dry=f.npcAt(seller,t,false),wet=f.npcAt(seller,t,true);
    if(f.raining(t)&&dry.atWork&&wet.atWork&&!wet.moving&&Math.hypot(dry.x-wet.x,dry.z-wet.z)>4.1){sample={t,dry,wet};break;}
   }
   assert.ok(sample,'real canonical schedule has a wet work anchor');f.setTime(sample.t);
   Object.assign(f.game.pState.pos,{x:sample.dry.x,z:sample.dry.z});
   f.game.weather={current:{state:'clear',precipitation:0}};
   bad(await f.jobs.foodLearning.find(f.foodId),'npc_absent');
   Object.assign(f.game.pState.pos,{x:sample.wet.x,z:sample.wet.z});ok(await f.jobs.foodLearning.find(f.foodId));
   const event=Object.values(f.store.get('v2.food.proofs.solo.v1').events)[0];assert.equal(event.raining,true);
   evidence('rain-policy',{sample,event});
  }finally{f.dispose();}
 });
});

test('NX28 authority rejects partial recipe early finish future and duplicate events from a damaged pending submission',async()=>{
 await withTestDOM(async({doc})=>{
  for(const fault of ['partial','early','future','duplicate']){
   const f=await setup({doc});try{
    const {learning,lesson}=await started(f),{root}=mounted(f,doc,lesson);
    if(fault==='partial'){
     play(f,root,lesson,teaInputs(lesson.task).slice(0,2));f.setTime(lesson.startedAtMs+100700);
    }else{
     const actual=play(f,root,lesson).events,j=journal(f);
     const events=structuredClone(actual);
     if(fault==='duplicate')events.splice(2,0,structuredClone(events[1]));
     j.lesson.status='submitting';j.lesson.submission={requestId:'nx28:damaged:'+fault,events};f.store.set(KEY,j);
     if(fault==='early'||fault==='future')f.setTime(lesson.startedAtMs+(fault==='early'?1000:100500));
    }
    const result=bad(await learning.finishLesson(lesson.lessonId));assert.ok(['invalid_lesson_log','incomplete_recipe'].includes(result.code),JSON.stringify(result));
    assert.equal(f.store.get(SO_KEY).accounts.solo.entries[f.food.soId].stamps.hoc,undefined);
    assert.equal(f.store.get(FOOD_KEY).receipts['food:lesson:'+JSON.stringify(['solo',lesson.lessonId])].finished,false);
   }finally{f.dispose();}
  }
 });
});

test('NX28 a definitive partial submission can continue real input using a different finish ID',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const {learning,lesson}=await started(f),{root}=mounted(f,doc,lesson),inputs=teaInputs(lesson.task);
   play(f,root,lesson,inputs.slice(0,2));bad(await learning.finishLesson(lesson.lessonId),'invalid_lesson_log');
   const serial=journal(f).nextSerial;assert.equal(journal(f).lesson.submission,null);
   play(f,root,lesson,inputs.slice(2));ok(await learning.finishLesson(lesson.lessonId));
   assert.equal(journal(f).nextSerial,serial+1);assert.equal(canSellFood(f.jobs.catalog,f.so.state,f.foodId),true);
  }finally{f.dispose();}
 });
});

test('NX28 committed lesson identity task and start are read-only and checked before mounting',async()=>{
 await withTestDOM(async({doc})=>{
  for(const damage of ['food','task','future-start','request']){
   const f=await setup({doc});try{
    const {learning,lesson}=await started(f),key='food:lesson:'+JSON.stringify(['solo',lesson.lessonId]),data=f.store.get(FOOD_KEY);
    const snapshot=learning.lesson(lesson.lessonId);assert.equal(Object.isFrozen(snapshot.task),true);assert.equal(Object.isFrozen(snapshot.task.cues[0]),true);
    if(damage==='food')data.receipts[key].foodId='banh_mi_que';
    if(damage==='task')data.receipts[key].task.mode='shift';
    if(damage==='future-start')data.receipts[key].startedAtMs=f.now()+1000;
    if(damage==='request')data.receipts['food:request:'+JSON.stringify(['solo',journal(f).lesson.startId])].verdict.lessonId='foodlesson:other';
    f.store.set(FOOD_KEY,data);bad(learning.lesson(lesson.lessonId),'invalid_lesson');
    const root=doc.createElement('section');doc.body.append(root);bad(learning.mountLesson(root,lesson.lessonId),'invalid_lesson');
    assert.equal(f.modals.size,0);assert.equal(root.querySelector('.food-frame'),null);
   }finally{f.dispose();}
  }
 });
});

test('NX28 account switch aborts live mounts and late completions cannot update a new view',async()=>{
 await withTestDOM(async({doc,host})=>{
  const f=await setup({doc});try{
   const {learning,lesson}=await started(f),{root}=mounted(f,doc,lesson);assert.equal(f.modals.size,1);
   const first=teaInputs(lesson.task)[0];f.setTime(lesson.startedAtMs+first.atMs);emit('frame');dispatchKey(root,first);f.advance(130);
   f.switchAccount();f.jobs.sample();assert.equal(f.modals.size,0);assert.equal(root.children.length,0);
   const before=f.storage.getItem(ROOT);bad(await learning.find(f.foodId),'session_unavailable');assert.equal(f.storage.getItem(ROOT),before);
   f.game.camera.position.set(888,999,777);emit('frame');assert.equal(f.game.camera.position.x,888);
  }finally{f.dispose();}
  const g=await setup({doc});try{
   const wait=deferred(),refresh=g.so.refresh;g.so.refresh=()=>wait.promise;
   const work=g.jobs.foodLearning.find(g.foodId);await turn();
   assert.ok(g.store.get(SO_KEY).accounts.solo.entries[g.food.soId].stamps.tim);
   g.switchAccount();g.jobs.sample();host.textContent='Replacement account view';
   wait.resolve({ok:true,data:{}});bad(await work,'session_unavailable');
   assert.equal(host.textContent,'Replacement account view');g.so.refresh=refresh;
  }finally{g.dispose();}
 });
});

test('NX28 closing the real Sổ while a start reply is delayed abandons its owned lesson',async()=>{
 await withTestDOM(async({doc,host})=>{
  const f=await setup({doc});let stop,restore;
  try{
   const learning=await tasted(f),reply=deferred();
   // Delay only delivery of the real producer response; task creation and
   // journal persistence still execute in the actual learning service.
   const binding=Object.getOwnPropertyDescriptor(f.so,'foodLearning');
   const delayed={...learning,async startLesson(id){const result=await learning.startLesson(id);await reply.promise;return result;}};
   Object.defineProperty(f.so,'foodLearning',{...binding,get:()=>delayed});
   restore=()=>Object.defineProperty(f.so,'foodLearning',binding);
   stop=mountJournal(host,{game:f.game,lang:'vi'},{page:'am_thuc',entryId:f.food.soId},f.so);await turn();
   host.querySelector('[data-food-learning="learn"]').click();await learning.whenIdle();await turn();
   assert.equal(journal(f).lesson.status,'active');stop();stop=null;
   reply.resolve();await turn();await learning.whenIdle();
   assert.equal(journal(f).lesson.status,'abandoned');assert.equal(learning.busy(),false);
   assert.equal(doc.querySelector('[data-food-learning-lesson]'),null);assert.equal(f.modals.size,0);
  }finally{stop?.();restore?.();f.dispose();}
 });
});

test('NX28 disabled and online factories touch no proofs store hooks service or save bytes',async()=>{
 assert.ok(fs.existsSync(new URL('../../js/v2/integration/food_learning.js',import.meta.url)),'NX28 missing ID-only learning factory');
 const {createFoodLearning}=await import('../../js/v2/integration/food_learning.js');
 const forbidden=new Proxy({},{get(){assert.fail('disabled/online accessed dependency');}});
 for(const game of [{v2:{getV2Enabled:()=>false}},{v2:{getV2Enabled:()=>true},net:{online:true}}]){
  const service=createFoodLearning(game,forbidden);assert.equal(service.enabled,false);bad(await service.ready);assert.equal(service.busy(),false);service.dispose();
 }
 await withTestDOM(async({doc,host})=>{
  for(const online of [false,true]){
   const f=await setup({doc,online,flag:online});let stop;
   try{
    const before=f.storage.getItem(ROOT),keys=[...f.storage.data.keys()];
    assert.equal(f.jobs.foodLearning,null);
    stop=mountJournal(host,{game:f.game,lang:'vi'},{page:'am_thuc',entryId:f.food.soId},f.so);await turn();
    assert.equal(host.querySelector('[data-food-learning]'),null);
    assert.equal(f.storage.getItem(ROOT),before);assert.deepEqual([...f.storage.data.keys()],keys);
    assert.equal(f.store.get('v2.food.proofs.solo.v1'),undefined);assert.equal(f.store.get(KEY),undefined);
   }finally{stop?.();f.dispose();}
  }
 });
});

test('NX28 validated standalone food bridge keeps seen-only entries unlearned and reports bad stamp order',async()=>{
 await withTestDOM(async({doc})=>{
  const {preflight}=await realContent(),catalog=preflight.soContent.catalog;
  const valid='so.am_thuc.mon01',seen='so.am_thuc.mon02',outOfOrder='so.am_thuc.mon03',wrong='so.am_thuc.mon04';
  const entry=(id,stamps,state='confirmed')=>({id,page:'am_thuc',state,seenAt:10,...(state==='confirmed'?{confirmedAt:10}:{}),...(stamps?{stamps}:{})});
  const source={version:1,accounts:{solo:{entries:{[valid]:entry(valid,{tim:10,nem:11,hoc:12}),[seen]:entry(seen,null,'seen_unconfirmed'),
   [outOfOrder]:entry(outOfOrder,{tim:12,nem:11,hoc:10}),[wrong]:entry(wrong,{nem:11})}}}};
  const storage=memoryStorage({[SO_KEY]:source,[IMPORT_KEY]:{accounts:{other:'keep-marker'}}});
  const original=storage.getItem(SO_KEY),f=await setup({doc,storage});try{
   assert.equal(f.so.importResult.ok,true);assert.equal(storage.getItem(SO_KEY),original);
   const marks=readSoMarks({storage,store:f.store,catalog});
   assert.ok(marks.unmapped.some(r=>r.key===outOfOrder));assert.ok(marks.unmapped.some(r=>r.key===wrong));
   assert.equal(f.so.state.entries[seen].state,'seen_unconfirmed');assert.equal(f.so.state.entries[outOfOrder].state,'seen_unconfirmed');
   assert.equal(f.so.state.entries[wrong].state,'seen_unconfirmed');
   assert.equal(canSellFood(f.jobs.catalog,f.so.state,f.jobs.catalog.foods.find(r=>r.soId===valid).id),true);
   for(const id of [seen,outOfOrder,wrong])assert.equal(canSellFood(f.jobs.catalog,f.so.state,f.jobs.catalog.foods.find(r=>r.soId===id).id),false);
   assert.equal(f.store.get('v2.food.proofs.solo.v1'),undefined);assert.equal(f.store.get(KEY),undefined);
   assert.equal(JSON.parse(storage.getItem(IMPORT_KEY)).accounts.other,'keep-marker');
   evidence('legacy-bridge',{marks,source,state:f.so.state,marker:JSON.parse(storage.getItem(IMPORT_KEY))});
  }finally{f.dispose();}
 });
});

test('NX28 standalone import never overwrites a newer shared stamp or unrelated wallet/account data',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   ok(await f.jobs.foodLearning.find(f.foodId));const current=structuredClone(f.so.state.entries[f.food.soId]),root=f.store.get(SO_KEY);
   root.accounts.other={entries:{keep:'other'}};root.accounts.solo.photoClaims={keep:{verdict:{pass:false}}};f.store.set(SO_KEY,root);
   f.store.set('v2.wallet.fixture',{balance:345,receipts:{keep:true}});
   const older={...current,seenAt:1,confirmedAt:1,stamps:{tim:1,nem:2,hoc:3}};
   f.storage.setItem(SO_KEY,JSON.stringify({entries:{[f.food.soId]:older}}));
   ok(await f.so.refresh());assert.deepEqual(f.so.state.entries[f.food.soId],current);
   assert.equal(canSellFood(f.jobs.catalog,f.so.state,f.foodId),false);
   const after=f.store.get(SO_KEY);assert.deepEqual(after.accounts.other,root.accounts.other);
   assert.deepEqual(after.accounts.solo.photoClaims,root.accounts.solo.photoClaims);
   assert.deepEqual(f.store.get('v2.wallet.fixture'),{balance:345,receipts:{keep:true}});
   assert.deepEqual(JSON.parse(f.storage.getItem(SO_KEY)).entries[f.food.soId],older);
  }finally{f.dispose();}
 });
});

test('NX28 failed legacy persistence leaves source and markers untouched until durable commit',async()=>{
 const {preflight}=await realContent(),id='so.am_thuc.mon01',entry={id,page:'am_thuc',state:'confirmed',seenAt:1,confirmedAt:1,stamps:{tim:1,nem:2}};
 const storage=memoryStorage({[SO_KEY]:{entries:{[id]:entry}},[IMPORT_KEY]:{accounts:{other:'untouched'}}});
 const beforeSource=storage.getItem(SO_KEY),beforeMarker=storage.getItem(IMPORT_KEY),store=createLocalSoloStore({storage});
 const api=createSoloSo({store,catalog:preflight.soContent.catalog,now:()=>V2_CLOCK_EPOCH_MS});
 storage.deny();bad(await importSoMarks({storage,store,catalog:preflight.soContent.catalog,api,accountId:'solo',online:false}));
 assert.equal(storage.getItem(SO_KEY),beforeSource);assert.equal(storage.getItem(IMPORT_KEY),beforeMarker);api.dispose();
 storage.deny(false);const reloaded=createLocalSoloStore({storage}),next=createSoloSo({store:reloaded,catalog:preflight.soContent.catalog,now:()=>V2_CLOCK_EPOCH_MS});
 try{
  ok(await importSoMarks({storage,store:reloaded,catalog:preflight.soContent.catalog,api:next,accountId:'solo',online:false}));
  assert.deepEqual((await next.state()).data.entries[id].stamps,entry.stamps);assert.equal(storage.getItem(SO_KEY),beforeSource);
  assert.equal(JSON.parse(storage.getItem(IMPORT_KEY)).accounts.other,'untouched');
 }finally{next.dispose();}
});

test('NX28 submission and orchestration journal stay bounded and unknown IDs do not allocate operations',async()=>{
 await withTestDOM(async({doc})=>{
  const f=await setup({doc});try{
   const l=f.jobs.foodLearning;bad(await l.find('constructor'),'unknown_food');bad(await l.taste('unknown_food'),'unknown_food');
   assert.equal(journal(f),undefined);
   const {lesson}=await started(f),{root}=mounted(f,doc,lesson),events=play(f,root,lesson).events;
   ok(await l.finishLesson(lesson.lessonId));const j=journal(f);
   assert.ok(Object.keys(j.foods).length<=30);assert.ok(Buffer.byteLength(JSON.stringify(j))<=FOOD_EVENT_LIMITS.bodyLimit+65536);
   assert.ok(Buffer.byteLength(JSON.stringify(j.lesson.submission))<=FOOD_EVENT_LIMITS.bodyLimit);
   assert.equal(checkFoodEvents(events,lesson.task).ok,true);assert.equal(j.lesson.submission.events.length,10);
   const ids=Object.values(j.foods).flatMap(r=>Object.values(r).flatMap(op=>[op.captureId,op.confirmId,...(op.consumptionId?[op.consumptionId]:[])]));
   ids.push(j.lesson.startId,j.lesson.submission.requestId);assert.equal(new Set(ids).size,ids.length);
   for(const id of ids)assert.match(id,/^[a-z0-9_.:-]{1,160}$/);
  }finally{f.dispose();}
 });
});
