import test from 'node:test';
import assert from 'node:assert/strict';
import {mount} from '../../js/phone/jobs4.js';
import {createJobs4Client} from '../../js/jobs4/index.js';
import {getV2Enabled,init} from '../../js/v2/registry.js';
import {loadTables} from './harness.mjs';
import {withTestDOM,deferred} from '../../tools/qa/i1d_test_support.mjs';

const tables=loadTables(undefined,['economy','ranks','jobs']);
const jobId='banh_mi_que';
const offers=[1,2].map(n=>({jobId,taskId:`j4:00000000-0000-4000-8000-00000000000${n}`,
  name:{vi:`Ca thử ${n}`,en:`Test shift ${n}`},rank:'hoc_viec',available:true,status:'offered',
  task:{durationS:1,target:n},minDurationS:1,payMin:100,payMax:200,jobXp:4}));

function callQueue(){
  const calls=[];
  return {calls,call(body){const wait=deferred();calls.push({...wait,body});return wait.promise;}};
}

// Retry intentionally returns void. Observe the actual view's busy transition
// after its deferred transport settles, without a timer or a guessed delay.
function nextIdle(root){
  const wait=deferred(),original=root.setAttribute;
  root.setAttribute=function(name,value){
    original.call(this,name,value);
    if(name==='aria-busy'&&value==='false'){root.setAttribute=original;wait.resolve();}
  };
  return wait.promise;
}

function click(button){
  assert.ok(button,'real phone button exists');
  assert.equal(button.disabled,false,'real phone button is enabled');
  return button.onclick();
}

async function withPhone(fn,{supplied=false,pluginThrows=false}={}){
  return withTestDOM(async env=>{
    const previous=getV2Enabled(),oldSet=globalThis.setInterval,oldClear=globalThis.clearInterval;
    const intervals=new Map(),stops=[];
    const stats={mounts:0,disposals:0,inputCalls:0,reservations:0,intervalStarts:0,intervalClears:0,results:[]};
    let serial=0,now=0,throwAccept=null;
    const offerQueue=callQueue(),acceptQueue=callQueue(),finishQueue=callQueue(),mounted=[];
    const transport={
      offers:()=>offerQueue.call(),
      accept(body){
        const promise=acceptQueue.call(body);
        if(throwAccept){const error=throwAccept;throwAccept=null;throw error;}
        return promise.then(value=>{if(value?.accepted===true)stats.reservations++;return value;});
      },
      finish:body=>finishQueue.call(body),
    };
    const plugin={id:jobId,group:'food',roles:['cook'],
      makeTask:()=>({durationS:1,target:1}),score:()=>({valid:true,quality:1,flags:[]}),minDurationS:task=>task.durationS,
      mount(args){
        stats.mounts++;const observed={...args};mounted.push(observed);
        if(pluginThrows)throw Error('nx60_plugin_mount_failed');
        const input=env.doc.createElement('button');input.textContent='Record test action';args.root.append(input);observed.input=input;
        const onInput=()=>{stats.inputCalls++;observed.recorded=args.record(observed.event);};
        input.addEventListener('click',onInput);
        return ()=>{stats.disposals++;input.removeEventListener('click',onInput);input.remove();};
      },
    };
    const clock={nowMs:()=>now},game={};
    const realClient=supplied?createJobs4Client({tables,plugins:[plugin],transport,clock,onResult:value=>stats.results.push(value)}):null;
    const params={transport,tables,plugins:[plugin],clock,
      // Empty plugin metadata makes an accidental replacement client observable:
      // only the supplied real client can mount this plugin and call onResult.
      ...(supplied?{client:{client:realClient,transport,tables,plugins:[]}}:{})};
    globalThis.setInterval=(fn,ms)=>{assert.equal(ms,1000);const id=++serial;intervals.set(id,fn);stats.intervalStarts++;return id;};
    globalThis.clearInterval=id=>{if(intervals.delete(id))stats.intervalClears++;};
    try{
      init({v2:{search:'?v2=0',buildFlag:true}}); // No scene/camera/renderer: never boot I1.
      assert.equal(getV2Enabled(),true);
      const f={...env,game,params,transport,plugin,realClient,stats,intervals,mounted,
        calls:{offers:offerQueue.calls,accept:acceptQueue.calls,finish:finishQueue.calls},
        throwNextAccept:error=>{throwAccept=error;},setNow:value=>{now=value;},
        async open(){
          assert.equal(game.jobs4,undefined);assert.equal(game.v2,undefined);
          const index=offerQueue.calls.length,stop=mount(env.host,{game,solo:true,lang:'en'},params);stops.push(stop);
          // initialize yields for readiness before requesting real offers.
          await Promise.resolve();
          assert.equal(offerQueue.calls.length,index+1);
          offerQueue.calls[index].resolve({jobs:structuredClone(offers),earnedToday:0,dailyCap:100000,ranks:{}});
          await stop.ready;
          assert.equal(env.host.querySelectorAll('.v2k-offer-card').length,2);
          assert.ok(env.host.querySelector('.v2k-daily-cap-strip'));
          assert.equal(env.host.querySelectorAll('.v2k-error-chip').length,0);
          const root=env.host.querySelector('.i1-phone');
          return {stop,root,buttons:offers.map(offer=>env.host.querySelector(`[data-task-id="${offer.taskId}"] [data-action="accept"]`))};
        },
      };
      await fn(f);
    }finally{
      for(const stop of stops.reverse())stop();
      globalThis.setInterval=oldSet;globalThis.clearInterval=oldClear;
      init({v2:{search:'?v2=0',buildFlag:previous}});
      assert.equal(intervals.size,0,'teardown releases every interval');
      assert.equal(stats.intervalClears,stats.intervalStarts);
      assert.equal(env.host.querySelector('.i1-phone'),null);
      assert.equal(env.doc.querySelectorAll('link[data-i1-phone],link[data-v2kit]').length,0);
    }
  });
}

function failReservation(f,mode,pending){
  if(mode==='refused')pending.resolve({accepted:false,error:'nx60_reservation_refused'});
  else if(mode==='rejected')pending.reject(Error('nx60_transport_rejected'));
  // The synchronous throw was armed before invoking the real button.
}
function refusalError(mode){return mode==='refused'?'nx60_reservation_refused':mode==='rejected'?'nx60_transport_rejected':'nx60_transport_threw';}
function assertRefused(f,view,mode){
  assert.equal(view.root.getAttribute('aria-busy'),'false','awaited view.run has released busy');
  assert.equal(f.host.querySelector('.v2k-error-chip')?.dataset.error,refusalError(mode),'original error reaches ErrorChip');
  assert.equal(f.stats.mounts,0);assert.equal(f.stats.reservations,0);
  assert.equal(f.stats.intervalStarts,0);assert.equal(f.intervals.size,0);
  assert.equal(f.host.querySelector('.v2k-running-task-card'),null);
  assert.equal(f.host.querySelector('.i1-phone-minigame').children.length,0);
}
function assertRunning(f,view,offerIndex=1){
  assert.equal(view.root.getAttribute('aria-busy'),'false');
  assert.equal(f.stats.reservations,1);assert.equal(f.stats.mounts,1);
  assert.equal(f.stats.intervalStarts,1);assert.equal(f.intervals.size,1);
  assert.ok(f.host.querySelector('.v2k-running-task-card'));
  assert.equal(f.mounted[0].offer.taskId,offers[offerIndex].taskId);
  assert.equal(f.mounted[0].ctx.game,f.game);
}

for(const mode of ['refused','rejected','thrown']){
  test(`NX60 ${mode} reservation allows accepting a different offer`,{timeout:5000},()=>withPhone(async f=>{
    const view=await f.open();
    if(mode==='thrown')f.throwNextAccept(Error(refusalError(mode)));
    const first=click(view.buttons[0]);assert.equal(f.calls.accept.length,1);
    failReservation(f,mode,f.calls.accept[0]);
    await first; // A pending view.run must never hide the failed-runner guard.
    assertRefused(f,view,mode);
    const second=click(view.buttons[1]);
    assert.equal(f.calls.accept.length,2,'the second offer must make a second transport.accept call');
    assert.deepEqual(f.calls.accept.map(call=>call.body),[
      {taskId:offers[0].taskId,reqId:0},{taskId:offers[1].taskId,reqId:1},
    ]);
    await click(view.buttons[0]);await click(view.buttons[1]);
    assert.equal(f.calls.accept.length,2,'duplicate pending clicks cannot reserve twice');
    assert.equal(f.stats.mounts,0);assert.equal(f.intervals.size,0);
    f.calls.accept[1].resolve({accepted:true});await second;
    assertRunning(f,view);
    await click(view.buttons[0]);await click(view.buttons[1]);
    assert.equal(f.calls.accept.length,2,'active runner retains the acceptance guard');
    const input=f.mounted[0].input;view.stop();
    assert.equal(f.stats.disposals,1);assert.equal(f.intervals.size,0);
    input.dispatchEvent(new Event('click'));assert.equal(f.stats.inputCalls,0,'close removes input listener');
  }));

  test(`NX60 ${mode} reservation supports the same-offer ErrorChip retry`,{timeout:5000},()=>withPhone(async f=>{
    const view=await f.open();
    if(mode==='thrown')f.throwNextAccept(Error(refusalError(mode)));
    const first=click(view.buttons[0]);failReservation(f,mode,f.calls.accept[0]);await first;
    assertRefused(f,view,mode);
    const idle=nextIdle(view.root);
    assert.equal(click(f.host.querySelector('[data-action="retry"]')),undefined,'ErrorChip retry handler returns void');
    assert.equal(f.calls.accept.length,2,'retry must make another reservation attempt');
    assert.equal(view.root.getAttribute('aria-busy'),'true');
    f.calls.accept[1].resolve({accepted:true});await f.calls.accept[1].promise;await idle;
    assertRunning(f,view,0);
    view.stop();assert.equal(f.stats.disposals,1);assert.equal(f.intervals.size,0);
  }));
}

for(const settlement of ['success','refused','rejected']){
  test(`NX60 close before ${settlement} settlement starts no input or timer`,{timeout:5000},()=>withPhone(async f=>{
    const view=await f.open(),pending=click(view.buttons[0]);
    await click(view.buttons[0]);await click(view.buttons[1]);assert.equal(f.calls.accept.length,1);
    view.stop();f.host.textContent='replacement view';
    if(settlement==='success')f.calls.accept[0].resolve({accepted:true});else failReservation(f,settlement,f.calls.accept[0]);
    await pending;
    assert.equal(f.host.textContent,'replacement view');assert.equal(f.stats.mounts,0);
    assert.equal(f.stats.intervalStarts,0);assert.equal(f.intervals.size,0);
  }));

  for(const release of ['close','account change']){
    test(`NX60 old ${settlement} settlement after ${release} and remount preserves the new runner`,{timeout:5000},()=>withPhone(async f=>{
      let account='first';if(release==='account change')f.game.net={online:true,economyAccountId:()=>account};
      const old=await f.open(),pending=click(old.buttons[0]);
      if(release==='close')old.stop();
      else{
        account='second';await click(old.buttons[1]); // lifecycle observes the changed identity and disposes synchronously.
        assert.equal(f.host.querySelector('.i1-phone'),null);
      }
      const next=await f.open(),accepted=click(next.buttons[1]);
      assert.equal(f.calls.accept.length,2);
      f.calls.accept[1].resolve({accepted:true});await accepted;
      assert.equal(f.stats.mounts,1);assert.equal(f.intervals.size,1);
      const input=f.mounted[0].input,text=f.host.textContent;
      if(settlement==='success')f.calls.accept[0].resolve({accepted:true});else failReservation(f,settlement,f.calls.accept[0]);
      await pending;
      assert.equal(f.host.querySelector('.i1-phone'),next.root);assert.equal(f.host.textContent,text);
      assert.equal(f.stats.mounts,1);assert.equal(f.stats.disposals,0);
      assert.equal(f.stats.intervalStarts,1);assert.equal(f.intervals.size,1);
      assert.equal(f.host.querySelector('.v2k-error-chip'),null);
      f.mounted[0].event={kind:'hit',reactionMs:180};input.dispatchEvent(new Event('click'));
      assert.equal(f.mounted[0].recorded,true,'late settlement cannot dispose the new runner or its input');
      await click(next.buttons[0]);assert.equal(f.calls.accept.length,2);
      next.stop();assert.equal(f.stats.disposals,1);assert.equal(f.intervals.size,0);
    }));
  }
}

test('NX60 accepted reservation with a throwing plugin keeps the active runner and original error',{timeout:5000},()=>withPhone(async f=>{
  const view=await f.open(),pending=click(view.buttons[0]);
  f.calls.accept[0].resolve({accepted:true});await pending;
  assert.equal(f.stats.mounts,1);assert.equal(f.stats.reservations,1);
  assert.equal(f.host.querySelector('.v2k-error-chip')?.dataset.error,'nx60_plugin_mount_failed');
  assert.equal(view.root.getAttribute('aria-busy'),'false');
  assert.equal(f.host.querySelector('.v2k-running-task-card'),null,'known limitation: no HUD when plugin mount throws');
  assert.equal(f.stats.intervalStarts,0);
  await click(view.buttons[1]);assert.equal(f.calls.accept.length,1,'server-accepted runner must stay guarded');
  const idle=nextIdle(view.root);click(f.host.querySelector('[data-action="retry"]'));await idle;
  assert.equal(f.calls.accept.length,1);assert.equal(f.stats.mounts,1);
  assert.equal(f.mounted[0].host.record({reactionMs:180}),true,'startedAt=0 remains active after mount throws');
  view.stop();assert.equal(f.mounted[0].host.record({reactionMs:180}),false);
},{pluginThrows:true}));

test('NX60 supplied real client retains submitted guard, exact finish replay, receipt and input disposal',{timeout:5000},()=>withPhone(async f=>{
  const view=await f.open(),pending=click(view.buttons[0]);
  f.calls.accept[0].resolve({accepted:true});await pending;assertRunning(f,view,0);
  assert.equal(f.realClient.host.plugin(jobId).mount,f.plugin.mount);
  const mini=f.mounted[0],first={kind:'hit',reactionMs:180.125,value:1,payload:{point:0.375}},second={kind:'complete',reactionMs:181.875,payload:{lane:2}};
  for(const [at,event]of [[200.375,first],[1101.875,second]]){
    f.setNow(at);mini.event=event;mini.input.dispatchEvent(new Event('click'));assert.equal(mini.recorded,true);
  }
  const finish=click(f.host.querySelector('[data-i1-key="finish"]'));
  const submission=f.calls.finish[0].body;
  assert.deepEqual(submission,{taskId:offers[0].taskId,reqId:1,events:[{...first,atMs:200.375},{...second,atMs:1101.875}]});
  assert.equal(Object.isFrozen(submission),true);assert.equal(Object.isFrozen(submission.events[0].payload),true);
  await click(view.buttons[1]);assert.equal(f.calls.accept.length,1,'pending submission blocks another acceptance');
  f.calls.finish[0].reject(Error('nx60_finish_reply_lost'));await finish;
  assert.equal(f.host.querySelector('.v2k-error-chip')?.dataset.error,'nx60_finish_reply_lost');
  await click(view.buttons[1]);assert.equal(f.calls.accept.length,1,'failed submission retains its runner');
  f.setNow(1200);mini.event={kind:'late',reactionMs:180};mini.input.dispatchEvent(new Event('click'));assert.equal(mini.recorded,false);
  const idle=nextIdle(view.root);assert.equal(click(f.host.querySelector('[data-action="retry"]')),undefined);
  assert.equal(f.calls.finish.length,2);assert.equal(f.calls.finish[1].body,submission,'retry retains the exact request object and request ID');
  const receipt={finished:true,taskId:offers[0].taskId,money:123,jobXp:4,talentXp:0,quality:1,verifiedMinutes:1/60};
  f.calls.finish[1].resolve(receipt);await f.calls.finish[1].promise;await idle;
  assert.equal(f.stats.results.length,1,'the supplied client owns its original onResult callback');assert.equal(f.stats.results[0],receipt);
  assert.ok(f.host.querySelector('.v2k-pay-breakdown'));assert.equal(f.intervals.size,0);assert.equal(f.stats.disposals,1);
  assert.equal(await mini.host.finish(999),receipt,'completed receipt replays locally');assert.equal(f.calls.finish.length,2);
  const inputs=f.stats.inputCalls;mini.input.dispatchEvent(new Event('click'));assert.equal(f.stats.inputCalls,inputs,'finish releases input');
  const next=click(view.buttons[1]);assert.equal(f.calls.accept.length,2,'completed runner permits another shift');
  f.calls.accept[1].resolve({accepted:true});await next;
  assert.equal(f.stats.mounts,2);assert.equal(f.intervals.size,1);
  view.stop();assert.equal(f.stats.disposals,2);assert.equal(f.intervals.size,0);
},{supplied:true}));
