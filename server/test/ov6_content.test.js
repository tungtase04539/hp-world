import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {loadQuest3Content,createQuest3Engine} from '../src/game/quest3_engine.js';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {createQuest3World,quest3PublicPoints} from '../src/game/quest3_world.js';
import {chooseDialogue} from '../../js/shared/quest3.js';

const families={side:19,daily:30,weekly:8,season:6};
test('OV6 day-one demo content is published without production staging',async()=>{
 const content=await loadQuest3Content();
 for(const [name,count]of Object.entries(families)){
  assert.equal(content[name].quests.length,count);
  assert.ok(content[name].quests.every(q=>q.status==='live'),`${name}: reviewed content is invisible in production`);
 }
});

test('OV6 all 63 optional quests start, complete and claim through production authority; both daily routes and receipt replay',async()=>{
 // Functional authority evidence only: accepted-position and clock fixtures.
 // This is not a rendered-world, travel-duration or human reading certification.
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});let engine;
 try{
  await migrate(db);const content=await loadQuest3Content(),store=createQuest3Store(db);
  const account=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  let time=content.season.event.startAt,reqId=0,hour=10;
  const s={accountId:account,state:'active',corrEpoch:0,entity:{x:0,z:0},lastAcceptT:time};
  const world=createQuest3World({content,points:quest3PublicPoints(),now:()=>time});
  engine=createQuest3Engine({db,store,content,staging:false,config:{enabled:true,intentRate:1000},now:()=>time,resolveTarget:world.resolveTarget});
  const ctx=()=>({canPlay:true,age:18,gameHour:hour,position:{...s.entity},sessionId:'ov6-authority',questSupported:world.supportsQuest,perform:(intent,_t,story)=>world.perform(s,intent,story)});
  const arrive=target=>{
   const p=world.resolveTarget(target);assert.ok(p,'real public target '+JSON.stringify(target));
   time+=Math.ceil(Math.hypot(s.entity.x-p.x,s.entity.z-p.z)/17.6*1000)+1100;
   s.entity={x:p.x,z:p.z};s.lastAcceptT=time;world.eventsForState(s);
   time+=1100;s.lastAcceptT=time;world.eventsForState(s);
   const npc=content.npcs.npcs.find(n=>n.id===target.npcId);
   if(npc?.schedule?.hours?.length)hour=npc.schedule.hours[0][0];
  };
  async function command(kind,targetId,optionId){
   s.lastAcceptT=time;const state=await engine.state(account,ctx());
   const intent={kind,targetId,reqId:++reqId,sessionRevision:state.revision,...(optionId?{optionId}:{})};
   return {state:await engine.command(account,intent,ctx()),intent};
  }
  async function play(q,route=0){
   arrive(q.giver);
   assert.ok((await engine.catalog(account,ctx())).quests.some(x=>x.id===q.id),q.id+' must be available on production catalog');
   let {state}=await command('start',q.id);
   for(let guard=0;guard<100;guard++){
    const p=state.progress.find(p=>p.questId===q.id&&p.status==='active');if(!p)break;
    const step=q.steps.find(x=>x.id===p.stepId);assert.ok(step,q.id);
    const dialogue=p.choices?.dialogue;
    if(dialogue?.nodeId){
     const d=p.choices.dialogueDefinition,node=d.nodes.find(n=>n.id===dialogue.nodeId);
     const context={state:{age:18,flags:p.choices.flags??{},doneQuests:state.progress.filter(x=>x.status==='claimed').map(x=>x.questId)},now:{utcMs:time,gameHour:hour}};
     const option=node.options.find(o=>chooseDialogue(d,node.id,o.id,context));assert.ok(option,q.id+' dialogue option');
     arrive(dialogue.target);({state}=await command('choice',q.id,option.id));
    }else{
     const branch=step.anyOf?.find(b=>b.kind===(route?'talk':'goto'))??step;
     arrive(branch.target??q.giver);
     ({state}=await command(branch.kind,q.id,branch.kind==='photo'?'read_board':step.anyOf?'branch.'+branch.id:undefined));
    }
   }
   assert.ok(state.progress.some(p=>p.questId===q.id&&p.status==='done'),q.id+' completes');
   const paid=await command('claim',q.id);
   const ledger=await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[account]);
   await engine.command(account,paid.intent,ctx());
   assert.deepEqual((await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[account])).rows,ledger.rows,q.id+' replay never pays again');
   assert.ok(paid.state.progress.some(p=>p.questId===q.id&&p.status==='claimed'),q.id+' claimed');
  }
  for(const name of Object.keys(families))for(const q of content[name].quests)await play(q);
  time+=86400000;
  for(const q of content.daily.quests)await play(q,1);
 }finally{await engine?.close();await db.close();}
});
