import test from 'node:test';
import assert from 'node:assert/strict';
import { createOriginClient, firstHourStep } from '../../js/v2/origin.js';

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

// Every await in the real client has its own gate. No timers or replacement
// client implementation determine the reply order.
function harness() {
  const calls = [], slots = [], logs = [];
  let active = true, id = 10;
  const client = createOriginClient({
    getAccess() {
      const index = calls.length;
      const call = { token: deferred(), fetch: deferred(), json: deferred(), fetched: deferred(), parsing: deferred(), jsonReads: 0 };
      calls.push(call);
      (slots[index] ??= deferred()).resolve(call);
      return call.token.promise;
    },
    fetch(url, init) {
      const index = Number(init.headers.authorization.slice('Bearer fixture-access-'.length));
      const call = calls[index];
      call.url = url; call.init = init; call.fetched.resolve();
      return call.fetch.promise;
    },
    reqId: () => ++id,
    current: () => active,
    log: line => logs.push(line),
  });
  const started = index => (slots[index] ??= deferred()).promise;
  const releaseToken = index => calls[index].token.resolve(index % 2 ? { token: `fixture-access-${index}` } : `fixture-access-${index}`);
  const releaseResponse = (index, status = 200) => {
    const call = calls[index];
    call.fetch.resolve({ status, ok: status >= 200 && status < 300, json() {
      call.jsonReads++; call.parsing.resolve(); return call.json.promise;
    } });
  };
  async function holdAt(index, phase) {
    const call = await started(index);
    if (phase === 'token') return call;
    releaseToken(index); await call.fetched.promise;
    if (phase === 'fetch') return call;
    releaseResponse(index); await call.parsing.promise;
    return call;
  }
  async function reply(index, data, status = 200) {
    const call = await started(index);
    releaseToken(index); await call.fetched.promise;
    releaseResponse(index, status);
    if (status !== 404) { await call.parsing.promise; call.json.resolve(data); }
  }
  return { client, calls, logs, started, releaseToken, releaseResponse, holdAt, reply, changeAccount() { active = false; } };
}

const empty = extra => ({ origin: null, legacyAccount: false, ...extra });
const chosen = (origin = 'tho_cang') => ({ origin, legacyAccount: false, items: [], bonus: { groups: ['port'], remainingS: 36000, active: true } });
const step = client => firstHourStep({ v2: true, online: true, originState: client.state() });
const notFound = { ok: false, status: 404, error: 'not_found' };
const warning = '[v2 origin] unavailable (404)';

test('NX59: an old GET with null origin cannot erase choose(tho_cang) or reopen the first-hour picker', async () => {
  const h = harness(), oldData = empty(), choice = chosen();
  const old = h.client.refresh();
  await h.holdAt(0, 'fetch');
  const selecting = h.client.choose('tho_cang');
  await h.reply(1, choice);
  assert.deepEqual(await selecting, { ok: true, data: choice });
  assert.equal(h.client.state(), choice);
  await h.reply(0, oldData);
  assert.deepEqual(await old, { ok: true, data: oldData });
  assert.equal(h.client.state().origin, 'tho_cang');
  assert.equal(h.client.state(), choice);
  assert.equal(step(h.client), 'none');
});

test('a refresh sent during choose may commit null first and the older successful choice still fills it', async () => {
  const h = harness(), choice = chosen(), nullData = empty();
  const selecting = h.client.choose('tho_cang');
  await h.holdAt(0, 'json');
  const refreshing = h.client.refresh();
  await h.reply(1, nullData);
  assert.deepEqual(await refreshing, { ok: true, data: nullData });
  assert.equal(h.client.state(), nullData);
  await h.reply(0, choice);
  assert.deepEqual(await selecting, { ok: true, data: choice });
  assert.equal(h.client.state(), choice);
  assert.equal(step(h.client), 'none');
});

for (const [label, older, newer] of [
  ['two null DTOs', empty({ legacyAccount: true }), empty()],
  ['null before a stored choice', empty(), chosen('tai_xe')],
  ['two stored choices', chosen('tho_cang'), chosen('tai_xe')],
]) test(`reverse refresh completion retains the newer response: ${label}`, async () => {
  const h = harness(), old = h.client.refresh();
  await h.holdAt(0, 'json');
  const recent = h.client.refresh();
  await h.reply(1, newer); await recent;
  await h.reply(0, older);
  assert.deepEqual(await old, { ok: true, data: older });
  assert.equal(h.client.state(), newer);
});

test('a newer null refresh returns its own DTO without replacing a cached choice', async () => {
  const h = harness(), choice = chosen(), nullData = empty();
  const selecting = h.client.choose('tho_cang');
  await h.reply(0, choice); await selecting;
  const refreshing = h.client.refresh();
  await h.reply(1, nullData);
  assert.deepEqual(await refreshing, { ok: true, data: nullData });
  assert.equal(h.client.state(), choice);
  assert.equal(step(h.client), 'none');
});

test('a rejected null reply does not advance the committed generation', async () => {
  const h = harness(), first = chosen(), second = chosen('tai_xe');
  const seed = h.client.refresh(); await h.reply(0, first); await seed;
  const selecting = h.client.choose('tai_xe'); await h.holdAt(1, 'fetch');
  const refreshing = h.client.refresh(); await h.reply(2, empty()); await refreshing;
  await h.reply(1, second); await selecting;
  assert.equal(h.client.state(), second);
});

test('an older choice filling a newer null keeps the highest committed generation', async () => {
  const h = harness(), choice = chosen(), intermediateData = chosen('tai_xe');
  const selecting = h.client.choose('tho_cang'); await h.holdAt(0, 'fetch');
  const intermediate = h.client.refresh(); await h.holdAt(1, 'fetch');
  const newest = h.client.refresh(); await h.reply(2, empty()); await newest;
  await h.reply(0, choice); await selecting;
  await h.reply(1, intermediateData);
  assert.deepEqual(await intermediate, { ok: true, data: intermediateData });
  assert.equal(h.client.state(), choice);
});

for (const phase of ['token', 'fetch', 'json']) {
  test(`an old refresh held at ${phase} keeps entry order when choose finishes first`, async () => {
    const h = harness(), choice = chosen(), oldData = empty();
    const old = h.client.refresh(); await h.holdAt(0, phase);
    const selecting = h.client.choose('tho_cang'); await h.reply(1, choice); await selecting;
    await h.reply(0, oldData);
    assert.deepEqual(await old, { ok: true, data: oldData });
    assert.equal(h.client.state(), choice);
    assert.equal(step(h.client), 'none');
  });

  test(`an old choose held at ${phase} returns its own data and cannot replace a newer choice`, async () => {
    const h = harness(), oldChoice = chosen(), newChoice = chosen('tai_xe');
    const old = h.client.choose('tho_cang'); await h.holdAt(0, phase);
    const recent = h.client.choose('tai_xe'); await h.reply(1, newChoice); await recent;
    await h.reply(0, oldChoice);
    assert.deepEqual(await old, { ok: true, data: oldChoice });
    assert.equal(h.client.state(), newChoice);
  });
}

test('stale 404 refreshes preserve a newer choice and retain their error envelopes and one warning', async () => {
  const h = harness(), choice = chosen();
  const first = h.client.refresh(), second = h.client.refresh();
  await h.holdAt(0, 'fetch'); await h.holdAt(1, 'fetch');
  const selecting = h.client.choose('tho_cang'); await h.reply(2, choice); await selecting;
  for (const [index, pending] of [[0, first], [1, second]]) {
    await h.reply(index, undefined, 404);
    assert.deepEqual(await pending, notFound);
    assert.equal(h.calls[index].jsonReads, 0);
    assert.equal(h.client.state(), choice);
  }
  assert.deepEqual(h.logs, [warning]);
  assert.equal(step(h.client), 'none');
});

test('newer 404 refreshes after a choice must set unavailable and warn once', async () => {
  const h = harness(), selecting = h.client.choose('tho_cang');
  await h.reply(0, chosen()); await selecting;
  for (const index of [1, 2]) {
    const refreshing = h.client.refresh(); await h.reply(index, undefined, 404);
    assert.deepEqual(await refreshing, notFound);
    assert.deepEqual(h.client.state(), { origin: null, available: false });
    assert.equal(h.calls[index].jsonReads, 0);
  }
  assert.deepEqual(h.logs, [warning]);
  assert.equal(step(h.client), 'none');
});

for (const kind of ['choice', 'null refresh', '404 refresh']) {
  test(`an older ${kind} cannot replace a newer unavailable state`, async () => {
    const h = harness();
    const old = kind === 'choice' ? h.client.choose('tho_cang') : h.client.refresh();
    await h.holdAt(0, 'fetch');
    const recent = h.client.refresh(); await h.reply(1, undefined, 404); await recent;
    const unavailable = h.client.state(), data = kind === 'choice' ? chosen() : empty();
    await h.reply(0, data, kind === '404 refresh' ? 404 : 200);
    assert.deepEqual(await old, kind === '404 refresh' ? notFound : { ok: true, data });
    assert.equal(h.client.state(), unavailable);
    assert.deepEqual(h.logs, [warning]);
  });
}

test('a newer successful choice can recover from unavailable without resetting warn-once', async () => {
  const h = harness(), first = h.client.refresh();
  await h.reply(0, undefined, 404); await first;
  const data = chosen(), selecting = h.client.choose('tho_cang');
  await h.reply(1, data); await selecting;
  assert.equal(h.client.state(), data);
  const last = h.client.refresh(); await h.reply(2, undefined, 404); await last;
  assert.deepEqual(h.logs, [warning]);
});

test('normal 409 recovery returns the stored DTO and conflict:true with one POST request ID', async () => {
  const h = harness(), data = chosen('dan_chai'), selecting = h.client.choose('tho_cang');
  await h.reply(0, { error: 'already_chosen' }, 409);
  await h.reply(1, data);
  assert.deepEqual(await selecting, { ok: true, data, conflict: true });
  assert.equal(h.client.state(), data);
  assert.equal(step(h.client), 'none');
  assert.equal(h.calls.length, 2);
  assert.equal(h.calls[0].url, '/v1/origin/choose');
  assert.equal(h.calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(h.calls[0].init.body), { origin: 'tho_cang', reqId: 11 });
  assert.equal(h.calls[1].url, '/v1/origin');
  assert.equal(h.calls[1].init.method, 'GET');
  assert.equal(h.calls[1].init.body, undefined);
  for (const call of h.calls) {
    assert.equal(call.init.cache, 'no-store'); assert.equal(call.init.credentials, 'omit');
    assert.ok(call.init.signal instanceof AbortSignal);
  }
});

for (const lateConflict of [false, true]) {
  test(`old 409 recovery cannot replace a newer choice when the conflict arrives ${lateConflict ? 'after' : 'before'} it`, async () => {
    const h = harness(), oldData = chosen('dan_chai'), newData = chosen('tai_xe');
    const old = h.client.choose('tho_cang'); await h.holdAt(0, 'fetch');
    let recentIndex, recoveryIndex;
    if (lateConflict) { recentIndex = 1; recoveryIndex = 2; }
    else {
      await h.reply(0, { error: 'already_chosen' }, 409);
      await h.holdAt(1, 'fetch'); recoveryIndex = 1; recentIndex = 2;
    }
    const recent = h.client.choose('tai_xe');
    await h.reply(recentIndex, newData); await recent;
    if (lateConflict) await h.reply(0, { error: 'already_chosen' }, 409);
    await h.reply(recoveryIndex, oldData);
    assert.deepEqual(await old, { ok: true, data: oldData, conflict: true });
    assert.equal(h.client.state(), newData);
  });
}

test('a late 409 recovery keeps the original intent when a newer 404 has committed', async () => {
  const h = harness(), oldData = chosen('dan_chai'), selecting = h.client.choose('tho_cang');
  await h.holdAt(0, 'fetch');
  const refreshing = h.client.refresh(); await h.reply(1, undefined, 404); await refreshing;
  const unavailable = h.client.state();
  await h.reply(0, { error: 'already_chosen' }, 409);
  await h.reply(2, oldData);
  assert.deepEqual(await selecting, { ok: true, data: oldData, conflict: true });
  assert.equal(h.client.state(), unavailable);
  assert.deepEqual(h.logs, [warning]);
});

test('a newer 404 after successful 409 recovery must set unavailable', async () => {
  const h = harness(), selecting = h.client.choose('tho_cang');
  await h.reply(0, { error: 'already_chosen' }, 409);
  await h.reply(1, chosen('dan_chai')); await selecting;
  const refreshing = h.client.refresh(); await h.reply(2, undefined, 404);
  assert.deepEqual(await refreshing, notFound);
  assert.deepEqual(h.client.state(), { origin: null, available: false });
  assert.deepEqual(h.logs, [warning]);
});

for (const status of [404, 503]) {
  test(`409 recovery propagates its ${status} error envelope`, async () => {
    const h = harness(), selecting = h.client.choose('tho_cang');
    await h.reply(0, { error: 'already_chosen' }, 409);
    await h.reply(1, { error: 'temporarily_unavailable' }, status);
    assert.deepEqual(await selecting, status === 404 ? notFound : { ok: false, status, error: 'temporarily_unavailable' });
    assert.deepEqual(h.client.state(), status === 404 ? { origin: null, available: false } : null);
  });
}

for (const operation of ['refresh', 'choose', '409 recovery']) for (const phase of ['token', 'fetch', 'json']) {
  test(`account change during ${operation} ${phase} await prevents further effects`, async () => {
    const h = harness(), seedData = chosen('sinh_vien'), seed = h.client.refresh();
    await h.reply(0, seedData); await seed;
    const pending = operation === 'refresh' ? h.client.refresh() : h.client.choose('tho_cang');
    let index = 1;
    if (operation === '409 recovery') { await h.reply(1, { error: 'already_chosen' }, 409); index = 2; }
    const call = await h.holdAt(index, phase);
    h.changeAccount();
    if (phase === 'token') h.releaseToken(index);
    else if (phase === 'fetch') h.releaseResponse(index, 404);
    else call.json.resolve(chosen());
    assert.deepEqual(await pending, { ok: false, error: 'account_changed' });
    assert.equal(h.client.state(), seedData);
    assert.deepEqual(h.logs, []);
    assert.equal(h.calls.length, index + 1);
    assert.equal(call.jsonReads, phase === 'json' ? 1 : 0);
    if (phase === 'token') assert.equal(call.url, undefined);
  });
}

test('an account already changed at public entry never asks for access', async () => {
  const h = harness(); h.changeAccount();
  assert.deepEqual(await h.client.refresh(), { ok: false, error: 'account_changed' });
  assert.deepEqual(await h.client.choose('tho_cang'), { ok: false, error: 'account_changed' });
  assert.equal(h.calls.length, 0); assert.equal(h.client.state(), null);
});

for (const phase of ['token', 'fetch', 'json']) {
  test(`network failure during ${phase} keeps the cache and permits retry`, async () => {
    const h = harness(), seedData = empty({ legacyAccount: true }), seed = h.client.refresh();
    await h.reply(0, seedData); await seed;
    const failed = h.client.choose('tho_cang'), call = await h.holdAt(1, phase);
    call[phase].reject(new Error('fixture network failure'));
    assert.deepEqual(await failed, { ok: false, error: 'network' });
    assert.equal(h.client.state(), seedData);
    const data = chosen(), retry = h.client.choose('tho_cang');
    await h.reply(2, data);
    assert.deepEqual(await retry, { ok: true, data });
    assert.equal(h.client.state(), data);
    if (phase !== 'token') assert.equal(JSON.parse(call.init.body).reqId, 11);
    assert.equal(JSON.parse(h.calls[2].init.body).reqId, 12);
  });
}

test('a newer failed refresh does not block an older successful choice', async () => {
  const h = harness(), data = chosen(), selecting = h.client.choose('tho_cang');
  await h.holdAt(0, 'fetch');
  const refreshing = h.client.refresh(); await h.reply(1, { error: 'unavailable' }, 503);
  assert.deepEqual(await refreshing, { ok: false, status: 503, error: 'unavailable' });
  await h.reply(0, data); await selecting;
  assert.equal(h.client.state(), data);
});

test('missing access retains unauthorized and a later call can retry', async () => {
  const h = harness(), first = h.client.refresh();
  h.calls[0].token.resolve(null);
  assert.deepEqual(await first, { ok: false, error: 'unauthorized' });
  assert.equal(h.calls[0].url, undefined); assert.equal(h.client.state(), null);
  const data = chosen(), retry = h.client.refresh(); await h.reply(1, data);
  assert.deepEqual(await retry, { ok: true, data }); assert.equal(h.client.state(), data);
});
