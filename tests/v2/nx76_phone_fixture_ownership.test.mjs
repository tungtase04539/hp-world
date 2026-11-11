import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {runChild} from './fixtures/nx08/child.mjs';
import {until,pause,snapshot,signalOwned,live} from './fixtures/nx76/nx76_processes.mjs';
import {resourceScope} from './fixtures/nx76/nx76_resources.mjs';
import {createI1dServer} from '../../tools/qa/i1d_server.mjs';
import {loadI1dPrepared} from '../../tools/qa/i1d_fixtures.mjs';
import {withTestDOM,turn} from '../../tools/qa/i1d_test_support.mjs';
const {tables}=await loadI1dPrepared();
const fixture='tests/v2/fixtures/nx76/nx76_child_case.mjs';
const args=['--import','./tests/net/register.mjs','--test','--test-concurrency=1',fixture];
const dirs=[];
function caseDir(name){const base=process.env.NX76_OUT??process.env.NX08_OUT??os.tmpdir();fs.mkdirSync(base,{recursive:true});const dir=fs.mkdtempSync(path.join(base,'nx76-'+name+'-'));dirs.push(dir);return dir;}
function save(dir,name,value){fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(value,null,2)+'\n');}
async function cleanupRecorded(dir){
 const owned=new Map(),rows=snapshot();
 for(const file of ['parent.json','descendant-ready.json'])if(fs.existsSync(path.join(dir,file))){const data=JSON.parse(fs.readFileSync(path.join(dir,file)));for(const id of [data.pid,data.descendant])if(rows.has(id))owned.set(id,rows.get(id));}
 const errors=signalOwned(owned,'SIGTERM');const end=Date.now()+500;
 while(live(owned).length&&Date.now()<end)await pause(10);
 errors.push(...signalOwned(owned,'SIGKILL'));await until(()=>live(owned).length===0,3000,'fixture descendant cleanup');if(errors.length)throw new AggregateError(errors);
}

test('NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner',{timeout:20000},async()=>{
 const dir=caseDir('delayed');let settled=false,result,error;
 const running=runChild('delayed-consumer',args,{env:{NX76_CASE_DIR:dir}}).then(r=>{settled=true;result=r;},e=>{settled=true;error=e;});
 try{
  await until(()=>fs.existsSync(path.join(dir,'parent-exiting')),7000,'launcher exit boundary');
  const parent=JSON.parse(fs.readFileSync(path.join(dir,'parent.json')));
  await until(()=>{const row=snapshot().get(parent.pid);return !row||row.state==='Z';},3000,'launcher exit');
  await Promise.race([running,pause(150)]);
  save(dir,'close-boundary',{settled,parent,descendantReady:JSON.parse(fs.readFileSync(path.join(dir,'descendant-ready.json')))});
  assert.equal(settled,false,'runChild must retain descendant ownership after the launcher closes');
 }finally{fs.writeFileSync(path.join(dir,'release'),'check owner, then close borrowed context\n');await running;await until(()=>fs.existsSync(path.join(dir,'descendant-done.json')),6000,'descendant completion');await cleanupRecorded(dir);}
 if(error)throw error;save(dir,'result',result);assert.equal(result.code,0,result.output);assert.equal(result.tests,1);assert.equal(result.pass,1);assert.equal(result.fail,0);
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'descendant-check.json'))).ownerAlive,true);
 assert.ok(fs.existsSync(path.join(process.env.NX08_OUT,'delayed-consumer.tap')),'caller output survives bootstrap');
});

test('NX76 runChild timeout reaps a TERM-resistant detached descendant',{timeout:15000},async()=>{
 const dir=caseDir('timeout');let result;
 try{
  result=await runChild('timeout-consumer',args,{timeout:1500,env:{NX76_CASE_DIR:dir,NX76_CHILD_MODE:'timeout'}});save(dir,'result',result);
  assert.equal(result.timedOut,true);assert.ok(fs.existsSync(path.join(dir,'descendant-ready.json')),'child reached behavioral boundary');
  const {pid}=JSON.parse(fs.readFileSync(path.join(dir,'descendant-ready.json'))),row=snapshot().get(pid);
  assert.ok(!row||row.state==='Z','timed-out runChild must await detached descendant exit');
 }finally{await cleanupRecorded(dir);}
});

test('NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity',async()=>{
 const dir=caseDir('queue'),scope=resourceScope();let f;
 await scope.run(async()=>{
  f=await createI1dServer(tables);scope.own(()=>f.dispose());
  await withTestDOM(async({host})=>{
   const views=resourceScope();await views.run(async()=>{
    let serial=0;const id=()=>`76000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`;
    const command=(kind,args={})=>f.shop.command(f.buyer,{kind,requestId:id(),...args});
    const buy=await command('buy_cart');assert.equal(buy.ok,true);const open=await command('open',{lotId:buy.lotId});assert.equal(open.ok,true);const join=await command('queue_join',{zone:'k1'});assert.equal(join.ok,true);
    assert.equal((await f.shop.state(f.buyer)).queues.k1,1);
    const game=f.game(),ready=await game.v2.whenV2Ready();
    const {mount}=await import('../../js/phone/shop4.js'),stop=mount(host,{game,lang:'en'},{screen:'queue'});views.own(stop);await stop.ready;
    const row=host.querySelector('.v2k-queue-card');save(dir,'diagnosis',{account:ready.ports.account??null,netAccount:game.net.economyAccountId(),queuePosition:(await f.shop.state(f.buyer)).queues.k1,error:host.querySelector('.v2k-error-chip')?.dataset.error??null,hasQueueCard:!!row});
    assert.ok(row,'actual QueueCard must mount through the production readiness consumer');assert.equal(ready.ports.account,game.net.economyAccountId());assert.match(row.textContent,/1/);
    const leave=row.querySelector('[data-action="leave"]');assert.ok(leave);assert.equal(leave.disabled,false);leave.click();
    for(let i=0;i<300&&(await f.shop.state(f.buyer)).queues.k1;i++)await turn();assert.equal((await f.shop.state(f.buyer)).queues.k1,0);
    const sent=f.bodies.filter(r=>r.path==='/v1/shop4/command'&&r.body.kind==='queue_leave');assert.equal(sent.length,1);assert.equal(sent[0].body.zone,'k1');assert.match(sent[0].body.requestId,/^[a-f0-9-]{36}$/);
    const replay=await f.shop.command(f.buyer,structuredClone(sent[0].body));assert.equal(replay.ok,true);assert.equal(f.bodies.filter(r=>r.body.kind==='queue_leave').length,1);save(dir,'receipt',{sent,replay});
   });
  });
 });
});

test('NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure',async()=>{
 const scope=resourceScope(),seen=[],body=Error('body_fault'),one=Error('first_cleanup_fault'),two=Error('second_cleanup_fault');
 scope.own(async()=>{await turn();seen.push('first');throw one;});scope.own(async()=>{await turn();seen.push('second');throw two;});
 await assert.rejects(scope.run(()=>{throw body;}),error=>{assert.deepEqual(error.errors,[body,two,one]);return true;});
 await assert.rejects(scope.close(),error=>{assert.deepEqual(error.errors,[two,one]);return true;});assert.deepEqual(seen,['second','first']);
});

for(const mode of ['setup','dispose'])test(`NX76 real authority ${mode} fault is asserted and all owned disposers run`,{timeout:30000},async()=>{
 const dir=caseDir('fault-'+mode),log=path.join(dir,'events.jsonl');
 const result=await runChild('fault-'+mode,['--import','./tests/net/register.mjs','--import','./tests/v2/fixtures/nx76/fault-register.mjs','--test','--test-concurrency=1','tests/v2/fixtures/nx76/fault-case.mjs'],{timeout:20000,env:{NX76_FAULT:mode,NX76_FAULT_LOG:log}});
 save(dir,'result',result);assert.equal(result.code,0,result.output);assert.equal(result.tests,1);assert.equal(result.pass,1);assert.equal(result.fail,0);assert.equal(result.cancelled,0);assert.equal(result.skipped,0);
});

test('NX76 runChild cancellation awaits the resistant detached descendant without timing out',{timeout:15000},async()=>{
 const dir=caseDir('cancel'),controller=new AbortController();
 const running=runChild('cancel-consumer',args,{timeout:1500,signal:controller.signal,env:{NX76_CASE_DIR:dir,NX76_CHILD_MODE:'timeout'}});
 try{
  await until(()=>fs.existsSync(path.join(dir,'descendant-ready.json')),1200,'cancellation readiness');controller.abort();
  const result=await running;save(dir,'result',result);assert.equal(result.timedOut,false);assert.equal(result.aborted,true);
  const {pid}=JSON.parse(fs.readFileSync(path.join(dir,'descendant-ready.json'))),row=snapshot().get(pid);assert.ok(!row||row.state==='Z');
 }finally{controller.abort();await running;await cleanupRecorded(dir);}
});

test('NX76 runChild spawn error is bounded and leaves the borrowed owner available',{timeout:10000},async()=>{
 const dir=caseDir('spawn-error');await assert.rejects(runChild('spawn-error',args,{cwd:path.join(dir,'absent'),timeout:1500}),error=>error.code==='ENOENT');
 const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8')),health=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(3000)}).then(r=>r.json());assert.ok(health.webSocketDebuggerUrl);
});
