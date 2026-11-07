import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createI1Content} from '../../js/v2/integration/ports.js';
import {createI1Solo} from '../../js/v2/integration/solo.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';

export async function integrated(options={}){
  const {createI1ClientJobs}=await import('../../js/v2/integration/jobs.js');
  let at=Date.parse('2026-11-07T00:00:00Z');at=Math.ceil(at+realMsUntilGameHour(at,8));
  const counts=new Map(),cache=createI1Content({fetch:async url=>{
    const path=new URL(url).pathname;counts.set(path,(counts.get(path)??0)+1);
    return new Response(await fs.readFile(new URL(url)));
  }}),content=await cache.preflight();
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  const events=new EventTarget(),game={v2:{getV2Enabled:()=>true},tier:1,pState:{pos:{x:0,z:0}},dayNight:{mode:'pho'},net:null};
  const now=()=>at,solo=await createI1Solo({game,registry,tables:content.tables,now,storage:null,eventTarget:events});
  const controller=new AbortController(),ports={online:false,current:()=>!controller.signal.aborted};
  const client=await createI1ClientJobs(game,{solo,ports,content,registry,now,loadJson:cache.json,signal:controller.signal,eventTarget:events,...options});
  return {client,game,solo,registry,counts,content,cache,events,now,setAt:n=>at=n,controller,async close(){client.dispose();solo.dispose();}};
}

test('I1f installs one shared engine and registry adapter for the complete ordinary family union',async t=>{
  const f=await integrated();t.after(f.close);
  assert.equal(f.game.jobs4,f.client);assert.equal(f.client.store,f.solo.store);assert.equal(f.client.wallet,f.solo.wallet);
  const ids=f.client.plugins.map(p=>p.id).sort();
  const expected=f.content.tables.jobs.rows.filter(r=>['port','food','transport','service'].includes(r.group)&&r.id!=='ngu_dan_bien').map(r=>r.id).sort();
  assert.deepEqual(ids,expected);assert.equal(ids.length,new Set(ids).size);
  const registered=f.registry.solo('jobs4');assert.equal(registered.store,f.solo.store);
  assert.equal(registered.engine,f.client.engine);assert.equal(f.client.tour.store,f.solo.store);
  const {createI1ClientJobs}=await import('../../js/v2/integration/jobs.js');
  assert.equal(await createI1ClientJobs(f.game,{}),f.client);
  assert.ok([...f.counts.values()].every(n=>n===1));
  f.controller.abort();assert.equal(f.game.jobs4,undefined);
  await assert.rejects(f.client.transport.offers(),/session_unavailable/);
});

test('I1f one accepted ordinary task excludes every family and the real G6 mixed tour',async t=>{
  const f=await integrated();t.after(f.close);
  const response=await f.client.transport.offers(),food=response.jobs.find(o=>o.jobId==='banh_mi_que'),service=response.jobs.find(o=>o.jobId==='nghe_si');
  assert.equal(food.available,true,JSON.stringify(food));assert.equal(service.available,true,JSON.stringify(service));
  await f.client.transport.accept({taskId:food.taskId,reqId:1});
  await assert.rejects(f.client.transport.accept({taskId:service.taskId,reqId:2}),/not_eligible/);
  await assert.rejects(f.client.mixed.tour.create({role:'tho_anh',reqId:'one'}),/not_eligible/);
  assert.equal(f.client.state().active.taskId,food.taskId);
});
