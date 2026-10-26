import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {createQuest3Engine,loadQuest3Content} from '../src/game/quest3_engine.js';
import {createQuest3World,quest3PublicPoints} from '../src/game/quest3_world.js';
import {bootTestServer} from './helpers/client.mjs';
import {connectPlayer} from './core_util.mjs';
import {ACTION,CAPS,EVENT,S2C} from '../../js/shared/protocol.js';

test('CAPS retains RIDE independently of QUEST3 and drops unknown bits',async()=>{
 for(const enabled of [false,true]){
  const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:String(enabled)});
  try{
   const p=await connectPlayer(s,'TourCaps');p.c.action(1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.RIDE|CAPS.QUEST3|0x4000);
   const result=await p.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===1);
   assert.equal(result.args[1],0);
   const caps=s.app.get('sessions').byAccount.get(p.account.id).caps;
   assert.equal(caps,CAPS.SOCIAL1|CAPS.RIDE|(enabled?CAPS.QUEST3:0));
   p.c.close();
  }finally{await s.app.stop();}
 }
});

test('tour production authority persists every new kind, rejects distant/stale samples and replays safely',async()=>{
 const content=await loadQuest3Content(),q=structuredClone(content.main.quests[0]);
 q.version=33;delete q.dialogueId;
 q.steps=['intro','stamp','fact','postcard','event'].map((kind,i)=>({id:`s${i}`,kind,text:{vi:'QA',en:'QA'},...(['intro','stamp','fact'].includes(kind)?{eventId:'opera'}:kind==='event'?{event:'hp3d:phone-open',match:{app:'maps'}}:{})}));
 content.main.quests=[q];
 content.npcs.npcs.find(n=>n.id===q.giver.npcId).sceneAnchors={[q.id]:{x:-23.49,z:107.5}};
 for(const step of q.steps)step.target={...q.giver,radiusM:4};
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
 const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let time=1800000000000,req=0;
 const world=createQuest3World({content,points:quest3PublicPoints(),now:()=>time});
 const pos=world.resolveTarget(q.giver,{storyQuest:q}),s={accountId:account,corrEpoch:0,entity:{x:pos.x,z:pos.z},lastAcceptT:time};
 assert.notDeepEqual(pos,world.resolveTarget(q.giver),'scene leases never move public job points');
 const context=()=>({canPlay:true,age:18,gameHour:10,position:s.entity,sessionId:'tour',questSupported:world.supportsQuest,perform:(intent,_tutorial,story)=>world.perform(s,intent,story)});
 const options={db,store:createQuest3Store(db),content,config:{enabled:true,intentRate:1000},now:()=>time,resolveTarget:world.resolveTarget};
 let engine=createQuest3Engine(options);
 const command=async kind=>{const snapshot=await engine.state(account,context());const intent={kind,targetId:q.id,reqId:++req,sessionRevision:snapshot.revision};return {intent,state:await engine.command(account,intent,context())};};
 try{
  assert.equal(world.supportsQuest(q),true);await command('start');
  s.entity={x:pos.x+100,z:pos.z};await assert.rejects(command('intro'),{code:'not_eligible'});
  s.entity={x:pos.x,z:pos.z};time+=3000;await assert.rejects(command('intro'),{code:'not_eligible'});s.lastAcceptT=time;
  for(const step of q.steps){
   const {state,intent}=await command(step.kind),p=state.progress.find(p=>p.questId===q.id);
   assert.equal(p.counters[step.id],1);
   const replay=await engine.command(account,intent,context());assert.equal(replay.revision,state.revision);
   await engine.close();engine=createQuest3Engine(options);
   const restored=(await engine.state(account,context())).progress.find(p=>p.questId===q.id);assert.equal(restored.counters[step.id],1);
  }
  assert.equal((await engine.state(account,context())).progress.find(p=>p.questId===q.id).status,'done');
 }finally{await engine.close();await db.close();}
});
