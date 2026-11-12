import test, {mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';

test('NX111 controller imports without opening files, servers, timers or listeners', {timeout: 20000}, async () => {
  const url = new URL('../bots/v2_scen_social.mjs', import.meta.url);
  const source = await fs.readFile(url, 'utf8').catch(error => {
    assert.fail('NX111 owned social controller missing: ' + error.code);
  });
  assert.match(source, /export\s+async\s+function\s+runSocialScenario\b/);
  assert.equal(/^import .*from ['"](?!node:)/m.test(source), false);
  const script = `import fs from 'node:fs';import fsp from 'node:fs/promises';import {registerHooks} from 'node:module';
    const source=${JSON.stringify(source)},url=${JSON.stringify(url.href)};
    registerHooks({load(id,context,next){return id===url?{format:'module',source,shortCircuit:true}:next(id,context);}});
    const denied=()=>{throw Error('nx111_import_side_effect')};
    for(const key of ['readFileSync','writeFileSync','createWriteStream','mkdirSync'])fs[key]=denied;
    for(const key of ['readFile','writeFile','mkdir','access','open'])fsp[key]=denied;
    globalThis.setTimeout=denied;globalThis.setInterval=denied;globalThis.fetch=denied;
    const before=JSON.stringify(process.eventNames().map(String).sort());
    const module=await import(url);
    if(typeof module.runSocialScenario!=='function')throw Error('nx111_export');
    if(before!==JSON.stringify(process.eventNames().map(String).sort()))throw Error('nx111_listener');`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {timeout: 15000, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
});

test('NX111 CLI separates the group matrix and rejects ambiguous arguments before IO', {timeout: 10000}, async () => {
  const {parseSocialArgs, runSocialScenario} = await import('../bots/v2_scen_social.mjs');
  const common = ['--seed', '111', '--run-id', 'nx111_args', '--out', 'social.jsonl'];
  assert.deepEqual(parseSocialArgs([...common, '--only', 'group']).only, ['group']);
  assert.deepEqual(parseSocialArgs([...common, '--only', 'rental,eat,ride']).only, ['rental', 'eat', 'ride']);
  assert.equal(parseSocialArgs(common).out, path.resolve('social.jsonl'));
  for (const extra of [['--only', ''], ['--only', 'group,ride'], ['--only', 'eat,eat'], ['--only', 'unknown'],
    ['--seed', '112'], ['--resume']]) assert.throws(() => parseSocialArgs([...common, ...extra]), /nx111_/);
  for (const options of [null, {}, {seed: -1, runId: 'ok', out: 'x'}, {seed: 111, runId: 'bad/run', out: 'x'}]) {
    await assert.rejects(runSocialScenario(options), /nx111_/);
  }
});

test('NX111 real rental, unpaid eat and seated rides, replay, VN reset and immutable captures', {timeout: 285000}, async t => {
  const {runSocialScenario} = await import('../bots/v2_scen_social.mjs');
  const root = process.env.OUT ?? os.tmpdir();
  await fs.mkdir(root, {recursive: true});
  const dir = await fs.mkdtemp(path.join(root, 'nx111-fast-'));
  const out = path.join(dir, 'social.jsonl');
  const started = performance.now();
  // Date and app.nowMs are an explicit fixture clock; real network timers and
  // STATE spacing keep running. Production providers/scorers remain unchanged.
  const clock = {at: Date.now(), advance(target) { this.at = target; mock.timers.setTime(target); }};
  mock.timers.enable({apis: ['Date'], now: clock.at});
  let summary;
  try { summary = await runSocialScenario({seed: 111, runId: 'nx111_fast', out, only: ['rental', 'eat'], testClock: clock, signal: t.signal}); }
  finally { mock.timers.reset(); }
  assert.equal(summary.status, 'GO', JSON.stringify(summary.failures));
  assert.deepEqual(summary.order, ['rental', 'eat']);
  assert.equal(summary.groups.length, 0);
  assert.equal(summary.rental.status, 'PASS');
  assert.equal(summary.rental.completed, 1);
  assert.equal(summary.rental.capRefusal, 'pair_cap');
  assert.equal(summary.rental.activeRefusal, 'rental_active');
  assert.equal(summary.rental.reverseCompleted, 1);
  assert.equal(summary.rental.leaseSeconds, 86400);
  assert.equal(summary.eat.unpaidSuccess, 'PASS');
  assert.equal(summary.eat.paidLegacyRefusal, 'food_shift_already_paid');
  assert.equal(summary.eat.committedReader, true);
  assert.equal(summary.eat.effectRows, 1);
  assert.equal(summary.eat.cap, 'UNMEASURED');
  for (const control of ['directedPairs', 'sameDevice', 'dayReset', 'replayMoney']) assert.equal(summary.controls[control], 'PASS');
  assert.equal(summary.dayClock.label, 'app_now_ms_test_clock');
  assert.equal(summary.dayClock.pairLeftBefore, 0);
  assert.equal(summary.dayClock.pairLeftAfter, 1);
  assert.ok(summary.dayClock.leaseRemainingSeconds > 0);
  assert.equal(summary.dayClockCapture.reconciliationOk, true);
  assert.equal(summary.capture.reconciliationOk, true);
  assert.equal(summary.capture.parsedRows, summary.capture.lines);
  assert.equal(summary.capture.unexpectedErrors, 0);
  assert.equal(summary.shutdown, 'PASS');
  assert.match(summary.identity.baseHash, /^[a-f0-9]{40}$/);
  for (const field of ['sourceHash', 'configHash', 'controllerHash']) assert.match(summary.identity[field], /^[a-f0-9]{64}$/);
  const bytes = await fs.readFile(out, 'utf8');
  const {parseV2BotLine} = await import('../bots/v2_scenarios.mjs');
  const rows = bytes.trim().split('\n').map(parseV2BotLine);
  assert.equal(rows.length, summary.capture.lines);
  assert.ok(rows.some(row => row.kind === 'wallet' && row.source === 'shop4_counter'));
  for (const refusal of ['pair_cap', 'rental_active', 'food_shift_already_paid']) {
    assert.ok(rows.some(row => row.kind === 'action' && row.refusal === refusal), refusal);
  }
  assert.ok(rows.filter(row => row.kind === 'reconciliation').every(row => row.detail.ok));
  assert.equal(rows.at(-1).kind, 'stop');
  const before = bytes;
  await assert.rejects(runSocialScenario({seed: 111, runId: 'nx111_fast', out, only: ['rental', 'eat']}), /nx111_output_exists/);
  assert.equal(await fs.readFile(out, 'utf8'), before);
  // A fresh real-clock host keeps ride observations independent of the
  // accelerated counter fixture. Its rental also proves cross-service caps.
  const rideOut = path.join(dir, 'ride.jsonl');
  const ride = await runSocialScenario({seed: 111, runId: 'nx111_fast_ride', out: rideOut,
    only: ['rental', 'ride'], signal: t.signal});
  assert.equal(ride.status, 'GO', JSON.stringify(ride.failures));
  assert.deepEqual(ride.order, ['rental', 'ride']);
  assert.equal(ride.groups.length, 0);
  assert.equal(ride.ride.completed, 3);
  assert.equal(ride.ride.capRefusal, 'pair_cap');
  assert.equal(ride.controls.independence, 'PASS');
  assert.equal(ride.ride.wireCorrections, 0);
  assert.equal(ride.ride.decodeErrors, 0);
  assert.equal(ride.capture.reconciliationOk, true);
  assert.equal(ride.capture.unexpectedErrors, 0);
  assert.equal(ride.shutdown, 'PASS');
  for (const cell of ride.ride.cells) {
    assert.equal(cell.counted, true);
    assert.equal(cell.seated, true);
    assert.ok(cell.travelledM >= Math.max(150, .6 * cell.plannedM));
    assert.ok(cell.destinationErrorM <= 40);
    assert.ok(cell.minStateSpacingMs >= 45);
    assert.ok(cell.freshDriverMs <= 2500 && cell.freshPassengerMs <= 2500);
  }
  const rideRows = (await fs.readFile(rideOut, 'utf8')).trim().split('\n').map(parseV2BotLine);
  assert.equal(rideRows.length, ride.capture.lines);
  assert.equal(rideRows.filter(row => row.kind === 'wallet' && row.source === 'svc_wage' && row.service === 'ride').length, 3);
  assert.ok(rideRows.some(row => row.kind === 'action' && row.refusal === 'pair_cap'));
  assert.equal(rideRows.at(-1).kind, 'stop');
  assert.ok(performance.now() - started < 290000, 'selected regression must stay below the 300 s file budget');
});
