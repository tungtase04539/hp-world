import test from 'node:test';
import assert from 'node:assert/strict';
import { createTutorialPractice, PRACTICE_POINTS } from '../../js/shared/tutorial3_practice.js';
import { performTutorial3 } from '../src/game/tutorial3_world.js';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { TUTORIAL_SIGNALS, tutorialAdapters } from '../../js/onboarding3.js';

// Human-speed 500 ms accepted-STATE samples; no client positions enter the adapter.
function drive(observe) {
  let clock=1000.125, pos={x:0,z:0}, facts={}, action='sample', step;
  const sample=()=>observe(step,{now:clock+=500,...pos,station:{x:0,z:0},epoch:0,...facts},action);
  const at=(x,z,speed=5)=>{ const from={...pos}, length=Math.hypot(x-pos.x,z-pos.z), n=Math.max(1,Math.ceil(length/speed*2)); let done=false;
    for(let i=1;i<=n;i++){pos={x:from.x+(x-from.x)*i/n,z:from.z+(z-from.z)*i/n};done=sample()||done;} return done; };
  return t=>{
    step=t;pos={x:0,z:0};facts={};action='sample';sample();
    switch(t){
      case 'T0': return at(18,0);
      case 'T1': action='appearance';return sample();
      case 'T2': return at(24,0,8);
      case 'T3': action='read_sign';sample();sample();return sample();
      case 'T4': action='open_directions';sample();action='pin_guide';return sample();
      case 'T5': facts.nearGuide=true;action='talk';sample();facts.seated=true;return sample();
      case 'T6': facts.emoting=true;return sample();
      case 'T7': case 'T8': case 'T9': {
        let done=false;for(const [x,z] of PRACTICE_POINTS[t].slice(1)) done=at(x,z)||done;
        if(t==='T8'){ for(const answer of ['slow','stop','helmet']){action='answer_'+answer;done=sample();} }
        if(t==='T9')done=sample();return done;
      }
      case 'T11': facts.nearTea=true;action='voucher';return sample();
      case 'T12': facts.nearTea=true;action='greet';return sample();
      case 'T13': facts.stationStamped=true;action='passport';return sample();
    }
  };
}
const steps=Array.from({length:14},(_,i)=>'T'+i).filter(t=>t!=='T10');
test('F tutorial: thirteen adapter lessons complete with N1/map2/xe2 closed in solo and online',()=>{
  const local=createTutorialPractice(), runLocal=drive((t,s,a)=>local.observe(t,s,a));
  const session={accountId:'account',entity:{x:0,z:0},corrEpoch:0,lastAcceptT:0};
  const world={resolveTarget:()=>({x:0,z:0,reachable:true})};
  const runServer=drive((t,s,a)=>{
    session.entity={x:s.x,z:s.z};session.lastAcceptT=s.now;
    const event=performTutorial3(session,{targetId:t,optionId:a,position:{x:9999,z:9999}}, {step:t},world,s.now,s);
    assert.equal(Number.isSafeInteger(event?.serverAt),true);
    assert.ok(event.serverAt<=s.now);
    return event?.tutorialVerified===true;
  });
  for(const t of steps){assert.equal(runLocal(t),true,'solo '+t);assert.equal(runServer(t),true,'online '+t);}
  assert.equal(tutorialAdapters().passengerPractice,false);
});
test('F tutorial: solo fourteen-step reducer retains graduation across reconnect without skip',()=>{
  const values=new Map(), storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  let solo=createQuest3Solo({storage});
  const practice=createTutorialPractice(), run=drive((t,s,a)=>practice.observe(t,s,a));
  for(let i=0;i<14;i++){
    const t='T'+i;assert.equal(solo.state.onboarding.step,t);
    // T10 completion belongs to the real courier adapter; this fixture represents its verified job signal.
    if(t!=='T10')assert.ok(run(t),t);
    for(const signal of TUTORIAL_SIGNALS[t])solo.signal({signal,verified:true,eventId:t+signal});
    if(i===8)solo=createQuest3Solo({storage});
  }
  assert.equal(solo.state.onboarding.finished,true);assert.deepEqual(solo.state.onboarding.skipped,[]);
  assert.equal(solo.state.entitlements.length,4);assert.equal(solo.state.wallet,150000);
});
test('F tutorial: stale/future/corrected/forged samples fail and reconnect resets course evidence',()=>{
  const world={resolveTarget:()=>({x:0,z:0,reachable:true})};
  const session={accountId:'account',entity:{x:0,z:0},corrEpoch:0,lastAcceptT:1000};
  const intent={targetId:'T1',optionId:'appearance'}, tutorial={step:'T1'};
  assert.equal(performTutorial3(session,intent,tutorial,world,999),null);
  assert.equal(performTutorial3(session,intent,tutorial,world,3001),null);
  session.v={pending:true};assert.equal(performTutorial3(session,intent,tutorial,world,1000),null);session.v=null;
  assert.equal(performTutorial3(session,{...intent,targetId:'T13'},tutorial,world,1000),null);
  session.entity.x=10000;assert.equal(performTutorial3(session,intent,tutorial,world,1000).tutorialPending,true);
  const p=createTutorialPractice(), s={now:1000,x:0,z:0,station:{x:0,z:0},epoch:0};
  assert.equal(p.observe('T3',s,'read_sign'),false);
  assert.equal(p.observe('T3',{...s,now:2000,epoch:1},'read_sign'),false);
  assert.equal(p.observe('T3',{...s,now:1500,epoch:1},'read_sign'),false);
  assert.equal(p.observe('T3',{...s,now:3000,epoch:1},'read_sign'),true);
  const reconnect=createTutorialPractice();assert.equal(reconnect.observe('T7',{...s,x:24,now:4000}),false);
});


test('F tutorial: fourteen online engine steps persist across restart, with T10 reserved for paid job service',async()=>{
 const {createDb}=await import('../src/db/db.js');const {migrate}=await import('../src/db/migrate.js');
 const {createQuest3Store}=await import('../src/game/quest3_store.js');
 const {createQuest3Engine,loadQuest3Content}=await import('../src/game/quest3_engine.js');
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});
 try{
  await migrate(db);const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const store=createQuest3Store(db),content=await loadQuest3Content();let clock=1000.125;
  const context={canPlay:true,age:13,gameHour:10,position:{x:0,z:0}};
  const options={store,db,content,config:{enabled:true},now:()=>clock,staging:true};
  let engine=createQuest3Engine(options);await engine.state(account,context);
  let completed;
  const session={accountId:account,entity:{x:0,z:0},corrEpoch:0,lastAcceptT:0};
  const world={resolveTarget:()=>({x:0,z:0,reachable:true})};
  const run=drive((t,s,a)=>{clock=s.now;session.entity={x:s.x,z:s.z};session.lastAcceptT=s.now;
   const event=performTutorial3(session,{targetId:t,optionId:a},{step:t},world,clock,s);
   assert.equal(Number.isSafeInteger(event?.serverAt),true);assert.ok(event.serverAt<=clock);
   if(event?.tutorialVerified)completed=event;return event?.tutorialVerified===true;
  });
  for(let i=0;i<14;i++){
   const t='T'+i;completed=null;
   if(i===10){
    // Boundary contract: tutorial action alone can never pay or finish T10.
    assert.equal(performTutorial3(session,{targetId:t},{step:t},world,clock).tutorialPending,true);
    clock+=1000;completed={eventId:'paid:shipper:contract',accountId:account,serverAt:Math.floor(clock),kind:'job_done',verified:true,tutorialStep:t,tutorialVerified:true};
   }else assert.ok(run(t),t);
   const state=await engine.observe(account,completed,context);
   assert.equal(state.onboarding.finished,i===13);
   assert.equal(state.onboarding.step,i===13?null:i+1);
   // Recreate the engine/context after EVERY lesson, as on a new transport.
   await engine.close();engine=createQuest3Engine(options);
   const restored=await engine.state(account,{...context,sessionId:'resumed-'+i});
   assert.equal(restored.onboarding.step,i===13?null:i+1);
   // Duplicate observed completion cannot advance another lesson or grant twice.
   const replay=await engine.observe(account,completed,{...context,sessionId:'resumed-'+i});
   assert.equal(replay.onboarding.step,restored.onboarding.step);
  }
  const final=await store.getState(account);assert.equal(final.onboarding.skipped,0);assert.equal(final.entitlements.length,4);
  assert.ok(final.entitlements.every(item=>item.quantity===1));
  assert.equal(Number(final.wallet.balance),0,'tutorial replay itself never pays money');
  assert.ok(final.onboarding.started_at);assert.ok(final.onboarding.completed_at);
 }finally{await db.close();}
});
