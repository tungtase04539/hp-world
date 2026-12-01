import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {bootTestServer,getJson,testConfig} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {v2Enabled,loadTalentV2Config} from '../src/game/talent/v2.js';
import {V2_EFFECTS} from '../../js/shared/talent/v2.js';
const BASE_STATE_KEYS=['apiVersion','catalogVersion','revision','serverNow','level','xpTotal','mastery','masteryRewards','xp','nextXp','earnedPoints','spentPoints','unlockedBranches','nodes','milestones','primaryRole','showRoleIcon','daily','respec','rank','groupXpBonusPct','groupXpBonusUntil'].sort();
const BASE_CATALOG_KEYS=['apiVersion','catalogVersion','nodes','branches','roles'].sort();
const fixtureTask=async(db,id,{valid=true,afk=false}={})=>{
 const taskId='j4:'+randomUUID(),to=Date.now()-1000,from=to-240000;
 await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,valid,flags,accepted_at,finished_at,expires_at,revision,min_duration_s,active_seconds)
  VALUES($1,$2,'phu_bep','hoc_viec','1','{}','done',$3,$4,$5,$6,$6,2,0,240)`,[id,taskId,valid,JSON.stringify(afk?['afk']:[]),new Date(from),new Date(to)]);
 return taskId;
};
test('G19 explicit app.config.v2.enabled matches registry despite conflicting V2_ENABLED',async()=>{
 const old=process.env.V2_ENABLED;
 try{
  for(const enabled of [false,true]){
   process.env.V2_ENABLED=enabled?'0':'1';
   const config={...testConfig({TRANSPORT:'ws'}),v2:{enabled}};
   const s=await bootTestServer({}, {config});
   try{
    assert.equal(s.app.config.v2.enabled,enabled);
    assert.equal(s.app.has('v2bus'),enabled);
    assert.equal(v2Enabled(s.app),s.app.has('v2bus'));
    assert.equal(s.app.has('talentV2'),enabled);
   }finally{await s.app.stop();}
  }
 }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
test('G19 full HTTP flag off/on, legacy shapes, late bus delivery, chapter reconciliation and q-local provider',async()=>{
 const old=process.env.V2_ENABLED,config=loadTalentV2Config();
 try{
  for(const enabled of [false,true]){
   process.env.V2_ENABLED=enabled?'1':'0';
   const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'});
   let client;
   try{
    assert.equal(s.app.config.v2?.enabled,undefined);
    assert.equal(v2Enabled(s.app),s.app.has('v2bus'));
    const a=await guest(s,'NguoiThu');client=(await connectPlayer(s,'NguoiThu',{auth:a})).c;
    const id=a.account.id,headers={authorization:'Bearer '+a.accessToken},db=s.app.db;
    const read=await getJson(s.game+'/v1/talents',{headers}),catalog=await getJson(s.game+'/v1/talents/catalog',{headers});
    assert.equal(read.status,200);assert.equal(catalog.status,200);
    assert.deepEqual(Object.keys(read.body).sort(),enabled?[...BASE_STATE_KEYS,'freeRespecAvailable'].sort():BASE_STATE_KEYS);
    assert.deepEqual(Object.keys(catalog.body).sort(),enabled?[...BASE_CATALOG_KEYS,'v2'].sort():BASE_CATALOG_KEYS);
    assert.deepEqual(Object.keys(read.body.respec).sort(),['fee','lastAppliedAt']);assert.equal(read.body.respec.fee,30000);
    assert.equal(s.app.has('talentV2'),enabled);assert.equal(s.app.has('v2bus'),enabled);
    if(enabled){assert.equal(read.body.freeRespecAvailable,true);assert.deepEqual(catalog.body.v2.effects,V2_EFFECTS);assert.equal(Object.keys(catalog.body.v2.text).length,40);}
    // The shared milestone format is accepted only by enabled choose_branch.
    await db.query("INSERT INTO game.talent_unlocks VALUES($1,'v2.chapter.0.done','fixture',0)",[id]);
    const choose=await post(s,'/v1/talents/command',{apiVersion:1,reqId:randomUUID(),expectedRevision:0,kind:'choose_branch',branchId:'trade'},headers);
    assert.equal(choose.status,enabled?200:422);if(!enabled)assert.equal(choose.body.code,'story_required');
    const taskId=await fixtureTask(db,id);
    if(enabled){
     const bus=s.app.get('v2bus'),payload={accountId:id,shiftId:taskId,jobId:'phu_bep',quality:1,valid:true,amount:0};
     assert.equal(bus.emit('v2.shift.done',payload),true);assert.equal(bus.emit('v2.shift.done',payload),true);
     const deadline=Date.now()+5000;let count=0;
     while(Date.now()<deadline){
      count=(await db.one('SELECT count(*)::int AS n FROM game.talent_activity_intervals WHERE account_id=$1 AND source_id=$2',[id,'jobs4:'+taskId+':1'])).n;
      if(count===1)break;await new Promise(r=>setTimeout(r,20));
     }
     assert.equal(count,1);
     assert.equal((await s.app.get('talents').state(id)).xp,20);
     const minor=(await db.one("INSERT INTO accounts(age_band) VALUES('16-17') RETURNING id")).id;
     const minorTask=await fixtureTask(db,minor);
     await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,(now() AT TIME ZONE $2)::date,240)',[minor,'Asia/Ho_Chi_Minh']);
     bus.emit('v2.shift.done',{...payload,accountId:minor,shiftId:minorTask});
     // Observe through the durable table so GET reconcile cannot win the race.
     let minorXp=0;const minorDeadline=Date.now()+5000;
     while(Date.now()<minorDeadline){minorXp=(await db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[minor]))?.xp??0;if(minorXp===30)break;await new Promise(r=>setTimeout(r,20));}
     assert.equal(minorXp,30);
     const ch=config.claims.find(row=>row.chapter==='ch2');
     await db.query("INSERT INTO quest_progress(account_id,quest_id,cycle,quest_version,status,step_id,counters,choices,event_ids,revision) VALUES($1,$2,'once',1,'claimed',NULL,'{}','{}','[]',1)",[id,ch.lastQuestId]);
     const state=await s.app.get('talents').state(id);assert.ok(state.milestones.includes('v2.chapter.2.done'));assert.ok(state.unlockedBranches.includes('arts'));
     const before=state.revision;assert.equal((await s.app.get('talents').state(id)).revision,before);
     await db.query("INSERT INTO game.talent_nodes VALUES($1,'craft.t2',0)",[id]);
     assert.deepEqual(await db.tx(q=>s.app.get('talentV2').params(q,id,{jobId:'phu_bep'})),{timingWindowMul:1.2});
     // The production bridge receives the wage adapter, while role policy remains unavailable.
     const instanceId=randomUUID();await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state) VALUES($1,'role','trade',$2,'active')",[instanceId,id]);
     const slot=await db.tx(q=>s.app.get('talentBridge').workSlots.reserve(q,id,instanceId,Date.now()-600000,Date.now()-1000));
     assert.deepEqual(await db.tx(q=>s.app.get('talentBridge').workSlots.settle(q,id,slot.slotId,'role:non-wage')),{wage:0,ledgerId:null});
    }else{
     const state=await s.app.get('talents').state(id);assert.equal(state.xp,0);
     assert.equal((await db.one('SELECT count(*)::int AS n FROM game.talent_activity_intervals WHERE account_id=$1',[id])).n,0);
     const slot=await db.tx(q=>s.app.get('talentBridge').workSlots.reserve(q,id,randomUUID(),Date.now()-600000,Date.now()-1000));
     await assert.rejects(db.tx(q=>s.app.get('talentBridge').workSlots.settle(q,id,slot.slotId,'role:legacy')),/service_unavailable/);
    }
   }finally{client?.ws.close();await s.app.stop();}
  }
  process.env.V2_ENABLED='true';assert.equal(v2Enabled({config:{v2:{enabled:false}}}),false);assert.equal(v2Enabled({config:{v2:{enabled:true}}}),true);
 }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
