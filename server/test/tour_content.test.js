import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createInteriors} from '../src/game/interiors.js';
import {placeById} from '../../js/shared/interior.js';
import {createQuest3Engine,loadQuest3Content} from '../src/game/quest3_engine.js';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {createQuest3World,quest3PublicPoints} from '../src/game/quest3_world.js';
import {storyStartTarget} from '../../js/shared/tour_steps.js';

test('current v33 tour completes all eighteen scenes through world authority and durable commands',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const content=await loadQuest3Content(),account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let time=1800000000000,reqId=0;
 const world=createQuest3World({content,points:quest3PublicPoints(),now:()=>time});
 const engine=createQuest3Engine({db,store:createQuest3Store(db),content,staging:false,config:{enabled:true,intentRate:1000},now:()=>time,resolveTarget:world.resolveTarget});t.after(()=>engine.close());
 const session={accountId:account,state:'active',corrEpoch:0,entity:{x:15,z:80},lastAcceptT:time};
 const context=()=>({canPlay:true,age:18,gameHour:10,position:session.entity,sessionId:'tour-test',questSupported:world.supportsQuest,perform:(intent,_tutorial,story)=>world.perform(session,intent,story)});
 function arrive(target,q){if(target){const p=world.resolveTarget(target,{storyQuest:q});assert.ok(p,JSON.stringify({target,q:q.id}));session.entity={x:p.x,z:p.z};}time+=2000;session.lastAcceptT=time;world.eventsForState(session);time+=1100;session.lastAcceptT=time;world.eventsForState(session);}
 async function command(kind,q,optionId){session.lastAcceptT=time;const s=await engine.state(account,context());return engine.command(account,{kind,targetId:q.id,reqId:++reqId,sessionRevision:s.revision,...(optionId?{optionId}:{})},context());}
 for(const q of content.main.quests){
  arrive(storyStartTarget(q),q);let state=await command('start',q),p=state.progress.find(p=>p.questId===q.id);
  for(let guard=0;p.status==='active'&&guard<90;guard++){
   const s=q.steps.find(s=>s.id===p.stepId),d=p.choices.dialogue,inDialogue=d?.stepId===s.id&&d.nodeId;
   arrive(inDialogue?d.target:s.target,q);
   const option=inDialogue?p.choices.dialogueDefinition.nodes.find(n=>n.id===d.nodeId).options[0].id:undefined;
   try{state=await command(inDialogue?'choice':s.kind,q,option);}catch(e){e.message+=' '+q.id+':'+s.id+':'+(d?.nodeId||s.kind);throw e;}p=state.progress.find(p=>p.questId===q.id);
  }
  assert.equal(p.status,'done',q.id);await command('claim',q);
 }
 const final=await engine.state(account,context());assert.equal(final.progress.filter(p=>p.status==='claimed'&&/^story\./.test(p.questId)).length,18);
 for(const q of content.main.quests)assert.deepEqual(q.rewards,{});
});
test('tour meal debits once across concurrent UUIDs, grants no bag food; low wallet is invited',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const place=placeById('rb-22712'),time=Date.now();const svc=createInteriors({db,now:()=>time,position:async()=>({...place,at:time})});
 for(const balance of [10000,0]){
  const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  if(balance)await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',$3,$3,1)",[id,'fixture:'+id,balance]);
  await svc.command(id,{action:'join',location:place.id});
  const request=()=>({action:'tour_meal',item:'food_banh_da_cua',requestId:crypto.randomUUID()});
  const [a,b]=await Promise.all([svc.command(id,request()),svc.command(id,request())]);assert.deepEqual(a,b);assert.equal(a.price,balance?4500:0);assert.equal(a.invited,!balance);
  assert.equal(Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance||0),balance?5500:0);
  assert.equal(Number((await db.one('SELECT count(*) n FROM player_quan_food WHERE account_id=$1',[id])).n),0);
  await svc.command(id,{action:'leave'});assert.deepEqual(await svc.command(id,request()),a);
 }
});
