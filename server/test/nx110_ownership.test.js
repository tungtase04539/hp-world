import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Writable} from 'node:stream';
import {runOwnershipScenario} from '../bots/v2_scen_ownership.mjs';
import {parseV2BotLine,V2_BOT_LOG_SCHEMA} from '../bots/v2_scenarios.mjs';

const temp=t=>{
  const dir=fs.mkdtempSync(path.join(process.env.OUT??os.tmpdir(),'nx110-test-'));
  if(!process.env.OUT)t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return name=>path.join(dir,name);
};
const rows=file=>fs.readFileSync(file,'utf8').trim().split('\n').map(parseV2BotLine);
const post=async(s,auth,url,body)=>{
  const r=await fetch(s.game+url,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+auth.accessToken},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  return {status:r.status,body:await r.json()};
};

test('NX110 export is import safe and rejects invalid options before side effects',async t=>{
  const output=temp(t)('absent.jsonl');
  const moduleUrl=new URL('../bots/v2_scen_ownership.mjs',import.meta.url).href;
  const child=spawnSync(process.execPath,['--input-type=module','-e',`await import(${JSON.stringify(moduleUrl)}); console.log('NX110_IMPORT_SAFE');`],{encoding:'utf8',timeout:10000});
  assert.equal(child.status,0,child.stderr);assert.equal(child.stdout.trim(),'NX110_IMPORT_SAFE');
  for(const options of [{actors:0},{actors:21},{gameMinutes:0},{gameMinutes:Infinity},{seed:-1},{runId:'bad/id'},{out:undefined},{unknown:true}]){
    await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:110,runId:'nx110_invalid',out:output,...options}),/nx110_options/);
    assert.equal(fs.existsSync(output),false);
  }
  const invalidCli=spawnSync(process.execPath,[fileURLToPath(new URL('../bots/v2_scen_ownership.mjs',import.meta.url)),
    '--actors','1','--actors','2','--out',output],{encoding:'utf8',timeout:10000});
  assert.equal(invalidCli.status,1);assert.equal(invalidCli.stderr.trim(),'nx110_options');
  assert.equal(fs.existsSync(output),false);
});

test('NX110 real routes complete prepared ownership, genuine offers, receipt replays and independent reconciliation',
  {timeout:240000},async t=>{
  const output=temp(t)('live.jsonl');
  const summary=await runOwnershipScenario({actors:2,gameMinutes:1,seed:110,runId:'nx110_regression',out:output});
  assert.equal(summary.status,'GO');assert.equal(summary.actorsConnected,2);assert.equal(summary.actorsCompleted,2);
  assert.equal(summary.clock.mode,'real');assert.equal(summary.clock.gameMinutes,1);
  assert.equal(summary.clock.minimumRealSeconds,7175/1440);
  assert.ok(summary.clock.elapsedRealSeconds>=summary.clock.minimumRealSeconds);
  assert.ok(summary.offers.schedulerWaitMs>0);assert.equal(summary.offers.accepted,2);
  assert.equal(summary.catalog.coreFronts,120);assert.equal(summary.catalog.stalls,150);
  assert.equal(summary.fixture.beforeCapture,true);assert.equal(summary.fixture.openingIsIncome,false);
  assert.ok(summary.fixture.walletPerActor>0&&summary.fixture.walletPerActor<2000000000);
  assert.equal(summary.fixture.transportLevel,10);
  assert.equal(summary.receipts.rent,2);assert.equal(summary.receipts.rentDebits,0);
  for(const source of ['house_buy','cart_buy','front_buy','fleet_buy','v2_till'])assert.ok(summary.wallet[source].count>=2,source);
  assert.ok(summary.passive.shop4_passive.applied>0);assert.ok(summary.passive.fleet_accrual.applied>0);
  assert.equal(summary.passive.v2_till.applied,0);
  assert.equal(summary.replays.ok,true);assert.ok(summary.replays.checked>=12);
  assert.equal(summary.legal.spacingOk,true);assert.equal(summary.legal.holdingCapsOk,true);
  assert.equal(summary.errors.server,0);assert.equal(summary.errors.http,0);assert.equal(summary.errors.bot,0);
  assert.equal(summary.reconciliationOk,true);assert.ok(summary.balances.every(a=>a.final>=0&&a.opening+a.delta===a.final));
  assert.deepEqual(summary.cleanup,{timers:0,sockets:0,clientWaiters:0});
  const capture=rows(output),stop=capture.at(-1);
  assert.equal(stop.kind,'stop');assert.equal(stop.detail.reconciliationOk,true);assert.equal(stop.detail.actorsConnected,2);
  assert.equal(capture.filter(r=>r.kind==='reconciliation'&&r.detail.ok).length,2);
  assert.ok(capture.every(r=>Object.keys(r).length===V2_BOT_LOG_SCHEMA.fields.length));
  assert.ok(capture.every(r=>/^[a-f0-9]{40}$/.test(r.baseHash)&&/^[a-f0-9]{64}$/.test(r.sourceHash)&&/^[a-f0-9]{64}$/.test(r.configHash)));
  assert.equal(capture.filter(r=>r.kind==='wallet'&&r.source==='fixture').length,0);
  const wallet=capture.filter(r=>r.kind==='wallet');
  assert.equal(wallet.reduce((n,r)=>n+r.net,0),summary.independent.walletNet);
  assert.equal(wallet.length,summary.independent.walletRows);
  const passive=capture.filter(r=>r.kind==='passive');
  assert.equal(passive.reduce((n,r)=>n+r.passiveCredit,0),summary.independent.passiveCredits);
  assert.equal(passive.length,summary.independent.passiveRows);
  assert.equal(new Set(capture.filter(r=>r.receipt).map(r=>r.receipt)).size,capture.filter(r=>r.receipt).length);
  assert.equal(JSON.parse(fs.readFileSync(output+'.summary.json','utf8')).status,'GO');
});

test('NX110 separate test clock: mixed cap, full till halts accrual, collect preserves earnedToday and refuses conflicting replay',
  {timeout:240000},async t=>{
  const output=temp(t)('test-clock.jsonl'),wallStart=Date.now();let clock=wallStart,checks=0;
  const summary=await runOwnershipScenario({actors:1,gameMinutes:1,seed:111,runId:'nx110_cap_clock',out:output,
    testClock:()=>clock+Date.now()-wallStart,
    onPhase:async({phase,server,actors})=>{
      if(phase!=='owned')return;
      const app=server.app,id=actors[0].account.id,passive=app.get('v2passive');
      const day=new Date(app.nowMs()+7*3600000).toISOString().slice(0,10);
      const initial=await app.db.tx(q=>passive.load(q,id,day));
      assert.ok(initial.cap>0);
      // Explicit synthetic stimuli to the real authority on this labelled server;
      // these amounts are never presented as measured route income.
      const room=initial.room,shop=Math.floor(room/2),fleet=room-shop;
      const credit=(bucket,amount,key)=>app.db.tx(q=>passive.credit(q,{accountId:id,vnDay:day,bucket,source:'nx110_test_stimulus',amount,key}));
      assert.equal((await credit('shop',shop,'nx110:cap:shop')).applied,shop);
      assert.equal((await credit('fleet',fleet,'nx110:cap:fleet')).applied,fleet);
      const full=await app.db.tx(q=>passive.load(q,id,day));
      assert.equal(full.till.total,full.cap);assert.equal(full.earned,full.cap);checks++;
      assert.equal((await credit('fleet',1,'nx110:cap:overflow')).applied,0);
      clock+=60000;
      const r=await fetch(server.game+'/v1/fleet',{headers:{authorization:'Bearer '+actors[0].accessToken},signal:AbortSignal.timeout(10000)});
      assert.equal(r.status,200);await r.json();
      const halted=await app.db.tx(q=>passive.load(q,id,day));
      assert.equal(halted.earned,full.earned);assert.equal(halted.till.total,full.till.total);checks++;
      const blocked=await app.db.one("SELECT COALESCE(sum(requested),0)::int requested,COALESCE(sum(applied),0)::int applied FROM v2_passive_credit WHERE account_id=$1 AND source='fleet_accrual'",[id]);
      assert.ok(blocked.requested>0);assert.equal(blocked.applied,0);
      const body={action:'collect',requestId:'nx110_cap_collect'};
      const collected=await post(server,actors[0],'/v1/services',body);
      assert.equal(collected.status,200,JSON.stringify(collected.body));
      const after=await app.db.tx(q=>passive.load(q,id,day));
      assert.equal(after.till.total,0);assert.equal(after.earned,full.earned);assert.equal(after.room,0);checks++;
      assert.equal((await credit('shop',1,'nx110:cap:after_collect')).applied,0);
      const count=Number((await app.db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[id])).n);
      assert.equal((await post(server,actors[0],'/v1/services',body)).status,200);
      assert.equal(Number((await app.db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[id])).n),count);
      const conflict=await post(server,actors[0],'/v1/services',{...body,bucket:'fleet'});
      assert.equal(conflict.status,409);assert.match(JSON.stringify(conflict.body),/idempotency_conflict/);checks++;
    }});
  assert.equal(checks,4);assert.equal(summary.clock.mode,'test');assert.equal(summary.reconciliationOk,true);
  assert.equal(summary.status,'GO');assert.deepEqual(summary.cleanup,{timers:0,sockets:0,clientWaiters:0});
});

test('NX110 capture initialization failure propagates and closes the disposable server',
  {timeout:90000},async t=>{
  const output=temp(t)('writer.jsonl');let stopped;
  const writable=new Writable({write(_chunk,_encoding,done){done(Error('nx110_writer_failure'));}});
  await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:112,runId:'nx110_writer',out:output,captureWritable:writable,
    onPhase:({phase,cleanup})=>{if(phase==='stopped')stopped=cleanup;}}),/nx110_writer_failure/);
  assert.deepEqual(stopped,{timers:0,sockets:0,clientWaiters:0});
});

test('NX110 abort after preparation drains capture and closes timers and sockets',
  {timeout:90000},async t=>{
  const output=temp(t)('abort.jsonl'),abort=new AbortController();let stopped;
  await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:114,runId:'nx110_abort',out:output,signal:abort.signal,
    onPhase:({phase,cleanup})=>{if(phase==='prepared')abort.abort();if(phase==='stopped')stopped=cleanup;}}),/nx110_aborted/);
  assert.deepEqual(stopped,{timers:0,sockets:0,clientWaiters:0});
  const capture=rows(output),stop=capture.at(-1);
  assert.equal(stop.kind,'stop');assert.equal(stop.detail.aborted,true);assert.equal(stop.detail.reconciliationOk,true);
});

test('NX110 unexpected participant disconnect fails closed with real socket evidence',
  {timeout:90000},async t=>{
  const output=temp(t)('disconnect.jsonl');let stopped;
  await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:115,runId:'nx110_disconnect',out:output,
    onPhase:async({phase,actors,cleanup})=>{if(phase==='prepared')await actors[0].client.terminate();if(phase==='stopped')stopped=cleanup;}}),/nx110_bot_failure/);
  assert.deepEqual(stopped,{timers:0,sockets:0,clientWaiters:0});
  const summary=JSON.parse(fs.readFileSync(output+'.summary.json','utf8'));
  assert.equal(summary.status,'NO-GO');assert.ok(summary.errors.bot>0);assert.equal(summary.actorsCompleted,0);
});

test('NX110 independent reconciliation corruption fails closed after real routes and retains failure evidence',
  {timeout:240000},async t=>{
  const output=temp(t)('corrupt.jsonl');let stopped;
  await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:113,runId:'nx110_corrupt',out:output,
    onPhase:async({phase,server,actors,cleanup})=>{
      if(phase==='before_stop')await server.app.db.query('UPDATE wallet_ledger SET balance=balance+1 WHERE id=(SELECT max(id) FROM wallet_ledger WHERE account_id=$1)',[actors[0].account.id]);
      if(phase==='stopped')stopped=cleanup;
    }}),/nx110_reconciliation|i1g_balance_chain|i1g_reconciliation/);
  assert.deepEqual(stopped,{timers:0,sockets:0,clientWaiters:0});
  assert.equal(JSON.parse(fs.readFileSync(output+'.summary.json','utf8')).status,'NO-GO');
});
