import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content } from '../src/game/quest3_engine.js';
import { createQuest3World } from '../src/game/quest3_world.js';

test('D4 authority: outside-shift notes, calendar, cosmetics, replay and bounded wait', async()=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
  const content=await loadQuest3Content(),store=createQuest3Store(db);
  const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  let time=content.season.event.startAt,reqId=0;
  const s={accountId:account,state:'active',corrEpoch:0,entity:{x:6,z:4},lastAcceptT:time};
  const points=content.passport.landmarkIds.map((id,i)=>({id,landmarkId:id,x:i*40,z:0,public:true,reachable:true}));
  const world=createQuest3World({content,points,now:()=>time});
  const engine=createQuest3Engine({db,store,content,staging:true,config:{enabled:true,intentRate:1000},now:()=>time,resolveTarget:world.resolveTarget});
  const ctx=()=>({canPlay:true,age:18,gameHour:2,position:{...s.entity},sessionId:'d4',questSupported:world.supportsQuest,perform:(intent,_t,story)=>world.perform(s,intent,story)});
  function arrive(target){const p=world.resolveTarget(target);assert.ok(p);s.entity={x:p.x,z:p.z};s.lastAcceptT=time;world.eventsForState(s);time+=1100;s.lastAcceptT=time;world.eventsForState(s);}
  async function command(kind,targetId,optionId){s.lastAcceptT=time;const state=await engine.state(account,ctx());const intent={kind,targetId,optionId,reqId:++reqId,sessionRevision:state.revision};if(!optionId)delete intent.optionId;return engine.command(account,intent,ctx());}
  try{
    const q=content.season.quests[0];arrive(q.giver);
    await command('start',q.id);arrive(q.steps[0].target);
    await assert.rejects(command('photo',q.id),{code:'not_eligible'});
    await command('photo',q.id,'read_board');arrive(q.steps[1].target);
    await command('talk',q.id);
    const before=await engine.state(account,ctx());
    const intent={kind:'claim',targetId:q.id,reqId:++reqId,sessionRevision:before.revision};
    const paid=await engine.command(account,intent,ctx());
    assert.equal((await engine.command(account,intent,ctx())).revision,paid.revision);
    assert.equal((await db.one('SELECT quantity FROM account_entitlements WHERE account_id=$1 AND item_id=$2',[account,'d4_frame_leaf'])).quantity,1);
    // A forged gift in a command cannot enter the entitlement store.
    await assert.rejects(engine.command(account,{...intent,reqId:++reqId,entitlements:['d4_frame_window']},ctx()),{code:'bad_request'});
    time=content.season.event.startAt+14*86400000;
    arrive(content.season.quests[1].giver);
    await assert.rejects(command('start',content.season.quests[1].id),{code:'not_eligible'});

    // Authored stories need no wait; exercise the retained adapter independently.
    const wait=structuredClone(content.main.quests.find(q=>q.id==='story.3.2'));
    wait.id='d4.wait_probe';wait.requires={};delete wait.dialogueId;
    wait.steps=[{id:'evening',kind:'wait',text:{vi:'Đợi giờ hẹn',en:'Wait for the meeting'},target:{...wait.giver,radiusM:4},when:{hourRange:[17,22]},maxWaitS:120}];
    const next=structuredClone(content);next.main.quests.push(wait);engine.reload(next);
    arrive(wait.giver);await command('start',wait.id);arrive(wait.steps[0].target??wait.giver);
    const p=(await engine.state(account,ctx())).progress.find(p=>p.questId===wait.id);
    time=p.choices.stepStartedAt+119999;s.lastAcceptT=time;
    await assert.rejects(command('wait',wait.id),{code:'not_eligible'});
    time++;s.lastAcceptT=time;
    const completed=await command('wait',wait.id);
    assert.equal(completed.progress.find(p=>p.questId===wait.id).status,'done');
    assert.equal(completed.progress.find(p=>p.questId===wait.id).choices.lastAction.skippedWait,false,'time cap does not masquerade as explicit skip');
    for(const [i,daily] of content.daily.quests.slice(0,2).entries()){
      arrive(daily.giver);await command('start',daily.id);
      const branch=daily.steps[0].anyOf.find(b=>b.kind===(i===0?'goto':'talk'));
      arrive(branch.target);
      let state=await command(branch.kind,daily.id,`branch.${branch.id}`);
      if(branch.kind==='talk'){
        assert.equal(state.progress.find(p=>p.questId===daily.id).status,'active');
        state=await command('choice',daily.id,'thanks');
      }
      assert.equal(state.progress.find(p=>p.questId===daily.id).status,'done');
      await command('claim',daily.id);
    }
    assert.equal((await store.getState(account)).wallet.balance,3000,'both daily routes use the real authoritative ledger');
    // A pre-D4 save keeps its pinned definition and still reads the public
    // note outside the NPC shift after upgrading the client/server adapter.
    const old=structuredClone(content.main.quests[0]);
    old.version=1;delete old.deskFallback;old.requires={};old.dialogueId='d4.pinned';old.steps=[{id:'talk',kind:'talk',text:old.title,target:old.giver}];
    const dialogueDefinition={id:old.dialogueId,entry:'start',nodes:[{id:'start',speakerId:old.giver.npcId,text:{vi:'Chào bạn.',en:'Hello.'},options:[{id:'leave',text:{vi:'Chào nhé.',en:'See you.'},next:null}]}]};
    await store.saveProgress(account,{questId:old.id,version:1,status:'active',stepId:old.steps[0].id,counters:{},choices:{definition:old,dialogueDefinition},eventIds:[]});
    arrive(old.giver);
    const resumed=await command('talk',old.id);
    const pinned=resumed.progress.find(p=>p.questId===old.id);
    assert.equal(pinned.choices.dialogue.nodeId,'start');
    assert.equal(pinned.choices.definition.deskFallback,undefined);
  } finally {await engine.close();await db.close();}
});
