import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture, recordPair} from './fixtures/nx269/runner_fixture.mjs';

function assertSnapshot(f, {offer = f.offer(), startedAt = 1000.125, eventCount = 2, submitted = true, result = null} = {}) {
  const snapshot = f.runner.snapshot();
  assert.deepEqual(snapshot, {taskId: offer.taskId, startedAt, elapsedMs: Math.max(0, f.now() - startedAt), eventCount, submitted, result});
  assert.equal(Object.isFrozen(snapshot), true);
}

function assertRequest(call, offer, reqId, events) {
  assert.deepEqual(Object.keys(call.body), ['taskId', 'reqId', 'events']);
  assert.equal(Number.isInteger(call.body.reqId) && call.body.reqId >= 0 && call.body.reqId <= 65535, true);
  assert.deepEqual(call.body, {taskId: offer.taskId, reqId, events});
  assert.equal(call.bytes, JSON.stringify({taskId: offer.taskId, reqId, events}));
  assert.equal(Object.isFrozen(call.body), true);
  assert.equal(Object.isFrozen(call.body.events), true);
  for (const event of call.body.events) {
    assert.equal(Object.isFrozen(event), true);
    assert.equal(Object.isFrozen(event.payload), true);
  }
  assert.throws(() => { call.body.reqId = 7; }, TypeError);
  assert.throws(() => { call.body.events[0].payload.point = 7; }, TypeError);
}

test('NX269 concurrent finish shares one transport and publishes completion once, then caches it', async t => {
  const f = fixture(t, {objectDisposer: true}), offer = f.offer();
  await f.start(offer, {reqId: 1});
  assert.equal(offer.minDurationS, 0);
  const mounted = f.mounts[0];
  assert.deepEqual(Object.keys(mounted), ['root', 'task', 'offer', 'ctx', 'host', 'record', 'clock', 'onEvent']);
  assert.equal(mounted.root, f.root);
  assert.equal(mounted.ctx, f.ctx);
  assert.equal(mounted.record, mounted.onEvent);
  assert.equal(mounted.host.record, mounted.record);
  assert.deepEqual(mounted.task, offer.task);
  const events = recordPair(f);
  assert.equal(mounted.clock.nowMs(), 1101.75);
  assert.equal(f.host.evaluate({jobId: offer.jobId, task: offer.task, events, elapsedS: 1.10175}).valid, true);

  const button = f.runner.finish(65535), key = mounted.host.finish();
  const waiters = Promise.all([button, key]);
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 1, 'overlapping finish must send exactly one request');
  const automatic = f.runner.finish();
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 1);
  assert.equal(f.results.length, 0);
  assert.equal(f.disposals.length, 0);
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assertSnapshot(f);
  assertRequest(f.calls.finish[0], offer, 65535, events);

  const result = {finished: true, money: 123, jobXp: 4, quality: 1};
  f.calls.finish[0].resolve(result);
  for (const received of [...await waiters, await automatic]) assert.equal(received, result);
  assert.deepEqual(f.results, [result]);
  assert.deepEqual(f.disposals, [offer.taskId]);
  assertSnapshot(f, {result});
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assert.equal(await f.runner.finish(23), result);
  assert.equal(await mounted.host.finish(), result);
  assert.equal(f.calls.finish.length, 1);
  assert.equal(f.calls.accept.length, 1);
  assert.deepEqual(f.results, [result]);
  f.runner.dispose(); f.runner.dispose();
  assert.deepEqual(f.disposals, [offer.taskId]);
});

test('NX269 concurrent rejection settles every waiter and explicit retry keeps the first frozen request', async t => {
  const f = fixture(t), offer = f.offer();
  await f.start(offer);
  const events = recordPair(f);
  const waiters = Promise.allSettled([f.runner.finish(42), f.mounts[0].host.finish(43)]);
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 1);
  const error = Error('nx269_network');
  f.calls.finish[0].reject(error);
  assert.deepEqual(await waiters, [{status: 'rejected', reason: error}, {status: 'rejected', reason: error}]);
  assert.equal(f.results.length, 0);
  assert.equal(f.disposals.length, 0);
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assertSnapshot(f);
  await assert.rejects(f.start(f.offer(2)), {message: 'runner_busy'});
  assert.equal(f.calls.accept.length, 1);

  f.setNow(1000.125);
  const retries = Promise.all([f.runner.finish(44), f.runner.finish(45)]);
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 2);
  assertRequest(f.calls.finish[0], offer, 42, events);
  assertRequest(f.calls.finish[1], offer, 42, events);
  assert.equal(f.calls.finish[1].body, f.calls.finish[0].body);
  assert.equal(f.calls.finish[1].bytes, f.calls.finish[0].bytes);
  const result = {finished: true, replay: true};
  f.calls.finish[1].resolve(result);
  for (const received of await retries) assert.equal(received, result);
  assert.deepEqual(f.results, [result]);
  assert.deepEqual(f.disposals, [offer.taskId]);
  assertSnapshot(f, {result});
  assert.equal(f.runner.record({reactionMs: 180}), false);
});

test('NX269 a synchronous port throw shares rejection with reentrant and overlapping callers before retry', async t => {
  const error = Error('nx269_sync_network');
  let reentered;
  const f = fixture(t, {onFinish(_body, current) {
    if (current.calls.finish.length !== 1) return;
    reentered = current.runner.finish(19);
    throw error;
  }});
  await f.start();
  const events = recordPair(f);
  const first = f.runner.finish(18), second = f.runner.finish(20);
  const waiters = Promise.allSettled([first, reentered, second]);
  assert.equal(f.calls.finish.length, 1, 'synchronous failure must not clear a still-pending flight');
  for (const received of await waiters) assert.deepEqual(received, {status: 'rejected', reason: error});
  assert.equal(f.results.length, 0);
  assert.equal(f.disposals.length, 0);
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assertSnapshot(f);
  const retry = f.runner.finish(21);
  assert.equal(f.calls.finish.length, 2);
  assertRequest(f.calls.finish[1], f.offer(), 18, events);
  assert.equal(f.calls.finish[0].body, f.calls.finish[1].body);
  assert.equal(f.calls.finish[0].bytes, f.calls.finish[1].bytes);
  const result = {finished: true};
  f.calls.finish[1].resolve(result);
  assert.equal(await retry, result);
  assert.deepEqual(f.results, [result]);
  assert.deepEqual(f.disposals, [f.offer().taskId]);
  assertSnapshot(f, {result});
});

for (const reply of [{finished: false, error: 'pending'}, null]) {
  test(`NX269 non-finished ${reply === null ? 'null' : 'reply'} clears the flight for an explicit retry`, async t => {
    const f = fixture(t), offer = f.offer();
    await f.start(offer);
    const events = recordPair(f);
    const waiters = Promise.all([f.runner.finish(18), f.runner.finish(19)]);
    await Promise.resolve();
    assert.equal(f.calls.finish.length, 1);
    f.calls.finish[0].resolve(reply);
    for (const received of await waiters) assert.equal(received, reply);
    assert.deepEqual(f.results, [reply], 'one publication per transport outcome');
    assert.equal(f.disposals.length, 0);
    assert.equal(f.runner.record({reactionMs: 180}), false);
    assertSnapshot(f);

    const retry = f.runner.finish(20);
    await Promise.resolve();
    assert.equal(f.calls.finish.length, 2);
    assertRequest(f.calls.finish[1], offer, 18, events);
    assert.equal(f.calls.finish[0].body, f.calls.finish[1].body);
    assert.equal(f.calls.finish[0].bytes, f.calls.finish[1].bytes);
    const result = {finished: true};
    f.calls.finish[1].resolve(result);
    assert.equal(await retry, result);
    assert.equal(await f.runner.finish(21), result);
    assert.equal(f.calls.finish.length, 2);
    assert.deepEqual(f.results, [reply, result]);
    assert.deepEqual(f.disposals, [offer.taskId]);
    assertSnapshot(f, {result});
  });
}

test('NX269 early finish refuses before submission and leaves recording open', async t => {
  const f = fixture(t), offer = f.offer(1, 1);
  await assert.rejects(f.runner.finish(9), {message: 'runner_inactive'});
  assert.deepEqual(f.runner.snapshot(), {taskId: null, startedAt: null, elapsedMs: 0, eventCount: 0, submitted: false, result: null});
  await f.start(offer);
  f.setNow(1200.5);
  assert.equal(f.mounts[0].record({reactionMs: 180.125, payload: {point: 0.375}}), true);
  await assert.rejects(f.runner.finish(10), {message: 'not_eligible'});
  assert.equal(f.calls.finish.length, 0);
  assert.equal(f.results.length, 0);
  assert.equal(f.disposals.length, 0);
  assertSnapshot(f, {offer, eventCount: 1, submitted: false});
  f.setNow(2101.875);
  assert.equal(f.runner.record({reactionMs: 181.875, payload: {point: 0.625}}), true);
  const done = f.runner.finish(11);
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 1);
  assert.equal(f.calls.finish[0].body.reqId, 11);
  assert.deepEqual(f.calls.finish[0].body.events.map(event => event.atMs), [200.375, 1101.75]);
  f.calls.finish[0].resolve({finished: true});
  const result = await done;
  assertSnapshot(f, {offer, result});
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assert.deepEqual(f.results, [result]);
  assert.deepEqual(f.disposals, [offer.taskId]);
});

for (const mode of ['success', 'non-finished', 'rejection']) {
  test(`NX269 disposal during finish suppresses late ${mode} publication and cleans UI once`, async t => {
    const f = fixture(t), offer = f.offer();
    await f.start(offer);
    recordPair(f);
    const waiters = Promise.allSettled([f.runner.finish(5), f.runner.finish(6)]);
    await Promise.resolve();
    assert.equal(f.calls.finish.length, 1);
    f.runner.dispose(); f.runner.dispose();
    assert.deepEqual(f.disposals, [offer.taskId]);
    const outcome = mode === 'rejection' ? Error('nx269_disposed_network') : {finished: mode === 'success'};
    if (mode === 'rejection') f.calls.finish[0].reject(outcome);
    else f.calls.finish[0].resolve(outcome);
    for (const received of await waiters) assert.deepEqual(received, mode === 'rejection'
      ? {status: 'rejected', reason: outcome} : {status: 'fulfilled', value: outcome});
    assert.equal(f.results.length, 0);
    assert.deepEqual(f.disposals, [offer.taskId]);
    assertSnapshot(f);
    assert.equal(f.runner.record({reactionMs: 180}), false);
    await assert.rejects(f.runner.finish(), {message: 'runner_inactive'});
    await assert.rejects(f.start(f.offer(2)), {message: 'runner_busy'});
    assert.equal(f.calls.accept.length, 1);
    assert.equal(f.calls.finish.length, 1);
  });
}

for (const rejected of [false, true]) {
  test(`NX269 disposal while accepting suppresses mounting after ${rejected ? 'rejection' : 'acceptance'}`, async t => {
    const f = fixture(t, {deferAccept: true});
    const started = f.start(), waiter = Promise.allSettled([started]);
    assert.equal(f.calls.accept.length, 1);
    f.runner.dispose(); f.runner.dispose();
    const outcome = rejected ? Error('nx269_accept_network') : {accepted: true};
    if (rejected) f.calls.accept[0].reject(outcome);
    else f.calls.accept[0].resolve(outcome);
    assert.deepEqual(await waiter, rejected ? [{status: 'rejected', reason: outcome}] : [{status: 'fulfilled', value: outcome}]);
    assert.equal(f.mounts.length, 0);
    assert.equal(f.results.length, 0);
    assert.equal(f.disposals.length, 0);
    assert.equal(f.calls.finish.length, 0);
    assert.equal(f.runner.record({reactionMs: 180}), false);
    assert.deepEqual(f.runner.snapshot(), {taskId: null, startedAt: null, elapsedMs: 0, eventCount: 0, submitted: false, result: null});
    await assert.rejects(f.start(), {message: 'runner_busy'});
    await assert.rejects(f.runner.finish(), {message: 'runner_inactive'});
  });
}

test('NX269 completion can mount a preaccepted second run before the first finalizer without clearing its flight', async t => {
  let secondStart, secondWaiters, firstCached;
  const f = fixture(t, {
    onResult(result, current) {
      if (result.run !== 1) return;
      firstCached = current.runner.finish();
      current.setNow(5000.25);
      secondStart = current.start({...current.offer(2), status: 'accepted', acceptedAt: current.now()});
    },
    onMount(args, current) {
      if (args.offer.taskId !== current.offer(2).taskId) return;
      assert.equal(args.record({reactionMs: 180.25, payload: {point: 0.25}}), true);
      current.setNow(5300.625);
      assert.equal(args.host.record({reactionMs: 181.5, payload: {point: 0.75}}), true);
      secondWaiters = Promise.all([args.host.finish(), current.runner.finish()]);
    },
  });
  await f.start();
  const originalMount = f.mounts[0], firstEvents = recordPair(f);
  const first = f.runner.finish(), duplicateFirst = f.runner.finish();
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 1);
  assertRequest(f.calls.finish[0], f.offer(), 1, firstEvents);
  const firstResult = {finished: true, run: 1};
  f.calls.finish[0].resolve(firstResult);
  assert.equal(await first, firstResult);
  assert.equal(await duplicateFirst, firstResult);
  assert.equal(await firstCached, firstResult);
  await secondStart;
  await Promise.resolve();
  assert.equal(f.mounts.length, 2);
  assert.deepEqual(f.disposals, [f.offer().taskId]);
  assert.deepEqual(f.results, [firstResult]);
  assert.equal(f.calls.accept.length, 1, 'preaccepted group work must not accept again');
  assert.equal(f.calls.finish.length, 2);
  const extra = f.runner.finish();
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 2, 'the old finalizer must not clear the second flight');
  assert.equal(originalMount.record({reactionMs: 180}), false, 'retired plugin cannot record into the next run');
  await assert.rejects(originalMount.host.finish(), {message: 'runner_inactive'});
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assertSnapshot(f, {offer: f.offer(2), startedAt: 5000.25});
  const secondEvents = [{reactionMs: 180.25, payload: {point: 0.25}, atMs: 0},
    {reactionMs: 181.5, payload: {point: 0.75}, atMs: 300.375}];
  assertRequest(f.calls.finish[1], f.offer(2), 3, secondEvents);
  const secondResult = {finished: true, run: 2};
  f.calls.finish[1].resolve(secondResult);
  for (const received of [...await secondWaiters, await extra]) assert.equal(received, secondResult);
  assert.equal(await f.runner.finish(), secondResult);
  assert.equal(f.calls.finish.length, 2);
  assert.deepEqual(f.results, [firstResult, secondResult]);
  assert.deepEqual(f.disposals, [f.offer().taskId, f.offer(2).taskId]);
  assertSnapshot(f, {offer: f.offer(2), startedAt: 5000.25, result: secondResult});
});

test('NX269 a later accepted run resets its snapshot and rejects retired plugin input before submission', async t => {
  const f = fixture(t);
  await f.start();
  recordPair(f);
  const first = f.runner.finish(), duplicate = f.runner.finish();
  assert.equal(f.calls.finish.length, 1, 'the port is called immediately and overlapping calls share it');
  const firstResult = {finished: true, run: 1};
  f.calls.finish[0].resolve(firstResult);
  assert.equal(await first, firstResult);
  assert.equal(await duplicate, firstResult);
  assert.equal(await f.runner.finish(), firstResult);
  assert.equal(await f.mounts[0].host.finish(), firstResult);
  f.setNow(5000.25);
  await f.start(f.offer(2));
  assert.equal(f.calls.accept.length, 2);
  assert.equal(f.calls.accept[1].body.reqId, 2, 'overlap and cached completion do not allocate request IDs');
  assertSnapshot(f, {offer: f.offer(2), startedAt: 5000.25, eventCount: 0, submitted: false});
  assert.equal(f.mounts[0].record({reactionMs: 180}), false);
  await assert.rejects(f.mounts[0].host.finish(), {message: 'runner_inactive'});
  assert.equal(f.calls.finish.length, 1);
  assert.equal(f.mounts[0].clock.nowMs(), 4000.125, 'a retired clock retains its original origin');
  const events = [{reactionMs: 180.25, payload: {point: 0.25}, atMs: 0},
    {reactionMs: 181.5, payload: {point: 0.75}, atMs: 300.375}];
  assert.equal(f.mounts[1].record(events[0]), true);
  f.setNow(5300.625);
  assert.equal(f.runner.record(events[1]), true);
  const second = f.runner.finish();
  assert.equal(f.calls.finish.length, 2);
  assertRequest(f.calls.finish[1], f.offer(2), 3, events);
  const secondResult = {finished: true, run: 2};
  f.calls.finish[1].resolve(secondResult);
  assert.equal(await second, secondResult);
  assert.equal(f.runner.record({reactionMs: 180}), false);
  assert.deepEqual(f.results, [firstResult, secondResult]);
  assert.deepEqual(f.disposals, [f.offer().taskId, f.offer(2).taskId]);
  assertSnapshot(f, {offer: f.offer(2), startedAt: 5000.25, result: secondResult});
});

test('NX269 a plugin disposer may dispose the runner reentrantly without late onResult or repeat cleanup', async t => {
  const f = fixture(t, {onDispose: (_args, current) => { current.runner.dispose(); current.runner.dispose(); }});
  await f.start();
  recordPair(f);
  const done = f.runner.finish();
  await Promise.resolve();
  assert.equal(f.calls.finish.length, 1);
  const result = {finished: true};
  f.calls.finish[0].resolve(result);
  assert.equal(await done, result);
  assert.deepEqual(f.disposals, [f.offer().taskId]);
  assert.equal(f.results.length, 0);
  assertSnapshot(f, {result});
  assert.equal(f.runner.record({reactionMs: 180}), false);
});
