import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';

test('NX111 import-safe social controller proves real routes, money and port membership', {timeout: 1700000}, async () => {
  const module = await import('../bots/v2_scen_social.mjs').catch(error => {
    assert.fail('NX111 owned social controller missing: ' + error.code);
  });
  assert.equal(typeof module.runSocialScenario, 'function');
  const outputRoot = process.env.OUT ?? path.join(os.tmpdir(), 'nx111-social');
  await fs.mkdir(outputRoot, {recursive: true});
  const dir = await fs.mkdtemp(path.join(outputRoot, 'nx111-regression-'));
  const out = path.join(dir, 'social.jsonl');
  const summary = await module.runSocialScenario({seed: 111, runId: 'nx111_regression', out});
  assert.equal(summary.schema, 'nx111-social/1');
  assert.equal(summary.status, 'GO', JSON.stringify(summary.failures));
  assert.deepEqual(summary.order, ['group', 'rental', 'eat', 'ride']);
  for (const size of [2, 3, 4]) {
    const cell = summary.groups.find(row => row.size === size && row.control === 'distinct');
    assert.ok(cell, 'missing real port group ' + size);
    assert.equal(cell.status, 'PASS');
    assert.equal(cell.members.length, size);
    for (const member of cell.members) {
      assert.equal(member.money, member.oracle);
      assert.ok(Math.abs(member.ratio - [0, 0, 1.10, 1.15, 1.20][size]) <= .01);
      assert.equal(member.ledgerRows, 1);
    }
  }
  for (const control of ['same_device', 'dropout', 'insufficient', 'daily_cap']) {
    assert.equal(summary.groups.find(row => row.control === control)?.status, 'PASS', control);
  }
  for (const key of ['rental', 'ride']) assert.equal(summary[key].status, 'PASS', key);
  assert.equal(summary.rental.completed, 1);
  assert.equal(summary.rental.capRefusal, 'pair_cap');
  assert.equal(summary.rental.activeRefusal, 'rental_active');
  assert.equal(summary.ride.completed, 3);
  assert.equal(summary.ride.capRefusal, 'pair_cap');
  assert.equal(summary.eat.unpaidSuccess, 'PASS');
  assert.equal(summary.eat.paidLegacyRefusal, 'food_shift_already_paid');
  assert.ok(['PASS', 'UNMEASURED'].includes(summary.eat.cap));
  assert.equal(summary.controls.directedPairs, 'PASS');
  assert.equal(summary.controls.independence, 'PASS');
  assert.equal(summary.controls.sameDevice, 'PASS');
  assert.equal(summary.controls.dayReset, 'PASS');
  assert.equal(summary.controls.replayMoney, 'PASS');
  assert.equal(summary.capture.reconciliationOk, true);
  assert.equal(summary.capture.parsedRows, summary.capture.lines);
  assert.equal(summary.capture.unexpectedErrors, 0);
  assert.equal(summary.shutdown, 'PASS');
  assert.match(summary.identity.baseHash, /^[a-f0-9]{40}$/);
  assert.match(summary.identity.sourceHash, /^[a-f0-9]{64}$/);
  assert.match(summary.identity.configHash, /^[a-f0-9]{64}$/);
  const bytes = await fs.readFile(out, 'utf8');
  const {parseV2BotLine} = await import('../bots/v2_scenarios.mjs');
  const rows = bytes.trim().split('\n').map(parseV2BotLine);
  assert.equal(rows.length, summary.capture.lines);
  assert.ok(rows.some(row => row.kind === 'wallet' && row.source === 'job4_wage'));
  assert.ok(rows.some(row => row.kind === 'action' && row.refusal === 'pair_cap'));
  assert.ok(rows.filter(row => row.kind === 'reconciliation').every(row => row.detail.ok));
  assert.equal(rows.at(-1).kind, 'stop');
});

test('NX111 module import has no IO, network, timer or listener side effects', async () => {
  const url=new URL('../bots/v2_scen_social.mjs',import.meta.url).href;
  const source=await fs.readFile(new URL(url),'utf8');
  assert.match(source,/export\s+async\s+function\s+runSocialScenario\b/);
  assert.equal(/^import .*from ['"](?!node:)/m.test(source),false);
  const script=`import fs from 'node:fs';import fsp from 'node:fs/promises';import {registerHooks} from 'node:module';
    const source=${JSON.stringify(source)},url=${JSON.stringify(url)};
    registerHooks({load(id,context,next){return id===url?{format:'module',source,shortCircuit:true}:next(id,context);}});
    const denied=()=>{throw Error('nx111_import_side_effect')};
    for(const key of ['readFileSync','writeFileSync','createWriteStream','mkdirSync'])fs[key]=denied;
    for(const key of ['readFile','writeFile','mkdir','access','open'])fsp[key]=denied;
    globalThis.setTimeout=denied;globalThis.setInterval=denied;globalThis.fetch=denied;
    const before=JSON.stringify(process.eventNames().map(String).sort());
    const module=await import(url);
    if(typeof module.runSocialScenario!=='function')throw Error('nx111_export');
    if(before!==JSON.stringify(process.eventNames().map(String).sort()))throw Error('nx111_listener');`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',script],{timeout:15000,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});

test('NX111 CLI rejects ambiguous inputs before any server or output is opened', async () => {
  const {parseSocialArgs,runSocialScenario}=await import('../bots/v2_scen_social.mjs');
  const parsed=parseSocialArgs(['--seed','111','--run-id','nx111_social','--out','social.jsonl']);
  assert.equal(parsed.seed,111);assert.equal(parsed.runId,'nx111_social');
  assert.equal(parsed.out,path.resolve('social.jsonl'));
  for(const args of [[],['--seed','NaN'],['--seed','-1'],['--seed','111','--seed','112'],
    ['--seed','111','--run-id','bad/run','--out','x'],['--seed','111','--run-id','ok','--out','x','--resume']]){
    assert.throws(()=>parseSocialArgs(args),/nx111_/);
  }
  for(const options of [null,{}, {seed:-1,runId:'ok',out:'x'}, {seed:111,runId:'bad/run',out:'x'}]){
    await assert.rejects(runSocialScenario(options),/nx111_/);
  }
});

test('NX111 owned port players produce valid input and physical replay for current public tasks', {timeout:60000}, async () => {
  const {planSocialPortWork}=await import('../bots/v2_scen_social.mjs');
  const {makeShipShift}=await import('../../js/shared/v2/jobs/port/ship_shift.js');
  const {validatePortEvents}=await import('../../js/shared/v2/jobs/port/common.js');
  const {createCraneCueProvider,replayCraneTrack}=await import('../../js/shared/v2/jobs/port/crane_physics.js');
  const {replayPortTruck}=await import('../../js/shared/v2/jobs/port/truck_physics.js');
  const tables={};
  for(const name of ['economy','jobs','ranks'])tables[name]=JSON.parse(await fs.readFile(new URL('../../content/v2/'+name+'.json',import.meta.url),'utf8'));
  for(const seed of [111,112,113]){
    const shift=makeShipShift(seed,{tables,nowMs:0,gameHour:8,weather:{kind:'clear'},members:[
      {accountId:'fixture_crane',role:'lai_cau',rank:'tho'},{accountId:'fixture_pin',role:'chang_buoc',rank:'tho'},
      {accountId:'fixture_truck',role:'xe_tai',rank:'tho_ca'},{accountId:'fixture_signal',role:'ra_hieu',rank:'tho'}]});
    const tasks=shift.task.rounds[0].roleTasks;
    const crane=await planSocialPortWork(tasks.lai_cau),physical=replayCraneTrack(crane.events,tasks.lai_cau);
    assert.equal(physical.valid,true,JSON.stringify(physical.flags));
    assert.equal(validatePortEvents(crane.events,tasks.lai_cau,{cueProvider:createCraneCueProvider(tasks.lai_cau)}).valid,true);
    assert.equal(crane.actions.length,6);
    const placedTimes=crane.actions.filter(a=>a.kind==='crane_placed').map(a=>a.atMs);
    const truck=await planSocialPortWork(tasks.xe_tai,{placedTimes});
    assert.equal(replayPortTruck(truck.events,tasks.xe_tai).valid,true);
    assert.equal(validatePortEvents(truck.events,tasks.xe_tai).valid,true);
    for(const role of ['chang_buoc','ra_hieu']){
      const plan=await planSocialPortWork(tasks[role],{track:crane.track});
      assert.equal(validatePortEvents(plan.events,tasks[role]).valid,true);
      assert.ok(plan.events.every(e=>e.reactionMs>=tables.jobs.validation.minReactionMs));
    }
    assert.ok(crane.events.every(e=>e.reactionMs>=tables.jobs.validation.minReactionMs));
    assert.ok(truck.events.every(e=>e.reactionMs>=tables.jobs.validation.minReactionMs));
  }
});
