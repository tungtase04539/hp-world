import assert from 'node:assert/strict';
import {mount} from '../../../../js/phone/jobs4.js';
import {loadTables} from '../../harness.mjs';
import {withTestDOM} from '../../../../tools/qa/i1d_test_support.mjs';

export const tables=loadTables(undefined,['economy','ranks','jobs']);
export function offer(taskId,jobId,extra={}){
  const row=tables.jobs.rows.find(row=>row.id===jobId);
  return {taskId,jobId,name:row?.name??{vi:'Ca thử',en:'Test shift'},rank:'hoc_viec',
    available:true,status:'offered',task:{target:taskId},minDurationS:0,...extra};
}
export function cards(host){return host.querySelectorAll('.v2k-offer-card');}
export function taskIds(host){return cards(host).map(card=>card.dataset.taskId);}
export async function click(button){
  assert.ok(button,'the real phone control exists');
  assert.equal(button.tagName,'BUTTON');assert.equal(button.type,'button');
  assert.equal(button.disabled,false);assert.equal(typeof button.onclick,'function');
  return button.onclick();
}
export async function filter(host,id){
  const button=host.querySelector(`[data-job-filter="${id}"]`);
  await click(button);return button;
}

// Only the transport and plugin input are controlled. The mount, G2 client,
// runner, lifecycle and G14 phone kit are the production implementations.
export async function withPhone(jobs,fn,{lang='en',groups=false}={}){
  return withTestDOM(async env=>{
    const oldSet=globalThis.setInterval,oldClear=globalThis.clearInterval;
    const intervals=new Map(),stops=[],mounted=[],calls=[];
    let serial=0,now=0,account='browse_a',response={jobs,earnedToday:0,dailyCap:100000,ranks:{}};
    const stats={mounts:0,disposals:0,inputs:0},groupCalls=[];
    const plugins=tables.jobs.rows.map(row=>({id:row.id,group:row.group,
      // Multiple roles without groupId must never become a group offer.
      roles:row.id==='boc_xep'?['lift','stack']:['worker'],
      makeTask:()=>({target:1}),minDurationS:()=>0,score:()=>({valid:true,quality:1,flags:[]}),
      mount(args){
        stats.mounts++;mounted.push(args);
        const input=env.doc.createElement('button');input.type='button';input.textContent='Record';args.root.append(input);
        input.onclick=()=>{stats.inputs++;return args.record({kind:'hit',reactionMs:180,value:args.task.target});};
        return ()=>{stats.disposals++;input.onclick=null;input.remove();};
      },
    }));
    const transport={
      async offers(){calls.push({kind:'offers'});return structuredClone(response);},
      async accept(body){calls.push({kind:'accept',body:structuredClone(body)});return {accepted:true};},
      async finish(body){calls.push({kind:'finish',body:structuredClone(body)});return {finished:true,money:321,jobXp:4,quality:1,verifiedMinutes:1};},
      ...(groups?{group:Object.fromEntries(['create','join','start','leave'].map(kind=>[kind,async body=>{
        groupCalls.push({kind,body:structuredClone(body)});return {groupId:'group_created'};
      }]))}:{}),
    };
    const game={v2:{getV2Enabled:()=>true},net:{online:true,cfg:{v2:true},economyAccountId:()=>account}};
    const params={tables,plugins,transport,clock:{nowMs:()=>now}};
    globalThis.setInterval=(fn,ms)=>{assert.equal(ms,1000);const id=++serial;intervals.set(id,fn);return id;};
    globalThis.clearInterval=id=>intervals.delete(id);
    const f={...env,game,params,transport,calls,groupCalls,mounted,stats,intervals,
      setJobs:jobs=>{response={...response,jobs};},setResponse:value=>{response=value;},
      setNow:value=>{now=value;},setAccount:value=>{account=value;},
      async open(){
        const stop=mount(env.host,{game,lang,solo:false},params);stops.push(stop);await stop.ready;
        assert.equal(env.host.querySelector('.v2k-error-chip'),null,'actual phone initialization succeeded');
        assert.ok(env.host.querySelector('.v2k-daily-cap-strip'));return stop;
      },
    };
    try{await f.open();return await fn(f);}
    finally{
      for(const stop of stops.reverse())stop();
      globalThis.setInterval=oldSet;globalThis.clearInterval=oldClear;
      assert.equal(intervals.size,0,'all view intervals are released');
      assert.equal(stats.disposals,stats.mounts,'every mounted plugin is disposed once');
      assert.equal(env.host.querySelector('.i1-phone'),null);
      assert.equal(env.doc.querySelectorAll('link[data-i1-phone],link[data-v2kit]').length,0);
    }
  });
}
