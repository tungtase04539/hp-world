import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createI1ClientPorts,createI1Content} from '../../js/v2/integration/ports.js';

test('I1c shared content validates all producers and fetches every JSON once per session',async()=>{
  const calls=new Map();
  const content=createI1Content({fetch:async url=>{const key=String(url);calls.set(key,(calls.get(key)??0)+1);return new Response(await fs.readFile(new URL(url)));}});
  const [a,b]=await Promise.all([content.preflight(),content.preflight()]);assert.equal(a,b);
  await content.json('content/v2/economy.json');await content.response(new URL('../../content/v2/economy.json',import.meta.url));
  assert.ok(a.soContent.catalog.rows.length>0);assert.equal(a.npc.records.length,80);
  assert.ok(calls.size>80);assert.ok([...calls.values()].every(n=>n===1));
});
test('I1c missing and malformed content errors name the input and never retry within a session',async()=>{
  for(const response of [()=>new Response('',{status:404}),()=>new Response('{}')]){
    let n=0;const c=createI1Content({fetch:async()=>{n++;return response();}});
    await assert.rejects(c.json('content/v2/economy.json'),/content\/v2\/economy.json/);
    await assert.rejects(c.json('content/v2/economy.json'),/content\/v2\/economy.json/);assert.equal(n,1);
  }
});
test('I1c rejects malformed NPC routes and transit geometry during preflight',async()=>{
  for(const corrupt of ['npc80/paths','transit_geo']){
    const content=createI1Content({fetch:async url=>{
      if(String(url).endsWith('/content/v2/'+corrupt+'.json'))return new Response(corrupt==='transit_geo'?'{"zones":[],"objects":[],"stops":[]}':'{}');
      return new Response(await fs.readFile(new URL(url)));
    }});
    await assert.rejects(content.preflight(),/i1_content_unavailable:content\/v2\//);
  }
});
test('I1c production HTTP port uses fresh access, DTOs, abort and drops late account replies',async()=>{
  let account='account_a',serial=0,reply,entered;
  const game={net:{online:true,economyAccountId:()=>account}};
  const session={get account(){return {id:account};},accessToken:async()=>({ok:true,token:'fixture-'+(++serial)})};
  const sent=[],port=createI1ClientPorts(game,{session,config:{http:'http://127.0.0.1:1'},fetch:async(url,init)=>{
    sent.push({url,init});if(url.endsWith('/slow')){entered?.();return await new Promise(r=>reply=r);}
    return new Response(JSON.stringify(url.endsWith('/refused')?{error:'too_far'}:{ok:true,balance:23}),{status:url.endsWith('/refused')?409:200});
  }});
  assert.deepEqual(await port.request({path:'/v1/world/state'}),{ok:true,data:{ok:true,balance:23},error:null,status:200});
  assert.equal((await port.request({path:'/refused'})).error,'too_far');
  assert.notEqual(sent[0].init.headers.authorization,sent[1].init.headers.authorization);
  const started=new Promise(r=>entered=r),pending=port.request({path:'/slow'});await started;
  account='account_b';reply(new Response('{"ok":true,"balance":999}'));
  assert.equal((await pending).error,'account_changed');assert.equal(port.signal.aborted,true);port.dispose();
});
test('I1c HTTP timeout also bounds a stalled access-token refresh and releases request census',async()=>{
  const p=createI1ClientPorts({net:{online:true,economyAccountId:()=> 'a'}},{config:{http:'http://127.0.0.1:1'},session:{account:{id:'a'},accessToken:()=>new Promise(()=>{})},timeoutMs:10});
  assert.equal((await p.request({path:'/v1/v2/needs'})).error,'timeout');assert.equal(p.pending(),0);p.dispose();
});
test('I1c stalled content is aborted by its deadline or session teardown and the failure stays cached',async()=>{
  for(const reason of ['deadline','teardown']){
    const controller=new AbortController();let calls=0,aborts=0;
    const c=createI1Content({signal:controller.signal,timeoutMs:reason==='deadline'?10:10000,
      fetch:(_url,{signal})=>{calls++;return new Promise((_,reject)=>{
        const abort=()=>{aborts++;reject(signal.reason);};
        if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
      });}});
    const pending=c.json('content/v2/economy.json');
    if(reason==='teardown')controller.abort(new Error('account_changed'));
    await assert.rejects(pending,/i1_content_unavailable:content\/v2\/economy.json:/);
    await assert.rejects(c.json('content/v2/economy.json'),/i1_content_unavailable/);
    assert.equal(calls,1);assert.equal(aborts,1);
  }
});
