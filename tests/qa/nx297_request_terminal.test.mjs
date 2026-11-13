import test from 'node:test';
import assert from 'node:assert/strict';
import { accountLoadEvents, accountingEvent } from '../../tools/qa/load_bytes.mjs';

const event = (method, params, sessionId) => accountingEvent(`Network.${method}`, params, sessionId);
const request = (id, timestamp, pathname, extra = {}, sessionId) => event('requestWillBeSent', {
  requestId: id, timestamp, request: { url: `http://127.0.0.1:8177${pathname}`, method: 'GET' }, ...extra,
}, sessionId);
const response = (id, timestamp, mimeType = 'application/octet-stream', extra = {}, sessionId) => event('responseReceived', {
  requestId: id, timestamp, response: { status: 200, mimeType, encodedDataLength: 80, ...extra },
}, sessionId);
const data = (id, timestamp, encodedDataLength, sessionId) => event('dataReceived', {
  requestId: id, timestamp, encodedDataLength, dataLength: encodedDataLength,
}, sessionId);
const finished = (id, timestamp, encodedDataLength, sessionId) => event('loadingFinished', { requestId: id, timestamp, encodedDataLength }, sessionId);
const failed = (id, timestamp, sessionId) => event('loadingFailed', { requestId: id, timestamp, errorText: 'synthetic failure' }, sessionId);

// Inline copy of the original NX138 events; no test-module or external input reads.
function originalFixture() {
  const partial = data('body', 10, 50);
  return [
    request('html', 1, '/index.html'), response('html', 2, 'text/html'), data('html', 3, 100), finished('html', 4, 180),
    request('body', 2, '/assets/self_made.glb'), response('body', 3, 'model/gltf-binary'), data('body', 9, 200), partial, structuredClone(partial),
    request('redirect', 2, '/old.js'), data('redirect', 4, 5),
    request('redirect', 5, '/fixture.json', { redirectResponse: { status: 302, mimeType: 'text/javascript', encodedDataLength: 95 } }),
    response('redirect', 6, 'application/json'), data('redirect', 8, 30), finished('redirect', 9, 110),
    request('marker', 10, '/__nyd_cutoff'), response('marker', 10.1, '', { status: 204 }),
    data('marker', 10, 777), finished('marker', 10.2, 80),
    data('body', 11, 900), finished('body', 12, 1230),
    request('late', 14, '/later.png'), response('late', 14.1, 'image/png'), data('late', 15, 42), finished('late', 16, 122),
  ];
}

function fixture() {
  const events = originalFixture();
  // The marker's response and excluded equality chunk must be monotonic too.
  events.find(e => e.params.requestId === 'marker' && e.method === 'Network.responseReceived').params.timestamp = 10;
  return events;
}

const rowFor = (result, id) => result.inventory.find(row => row.requestId === id);
function invalid(events, reason) {
  const result = accountLoadEvents(events);
  assert.equal(result.ok, false, 'contradictory evidence must fail');
  assert.match(result.reasons.join('; '), reason);
  return result;
}

test('NX297 data after finish cannot pass cold-byte accounting', () => {
  const events = originalFixture();
  events.push(data('html', 4.5, 7));
  const result = invalid(events, /html.*dataReceived.*after.*terminal.*finished/i);
  assert.equal(result.cutoff, 10);
  assert.equal(result.bytes, 392);
  assert.equal(result.totals.excludedMarker, 777);
  assert.equal(rowFor(result, 'html').dataEvents, 2);
});

test('NX297 data after failure retains the row, bytes and terminal reason', () => {
  const events = fixture();
  events[events.findIndex(e => e.params.requestId === 'html' && e.method === 'Network.loadingFinished')] = failed('html', 4);
  events.push(data('html', 5, 7));
  const result = invalid(events, /html.*dataReceived.*after.*terminal.*failed/i);
  assert.equal(rowFor(result, 'html').failed, 'synthetic failure');
  assert.equal(rowFor(result, 'html').bytes, 107);
  assert.match(result.reasons.join('; '), /synthetic failure/);
});

test('NX297 a distinct response after finish is contradictory even with valid byte fields', () => {
  const events = fixture();
  events.push(response('html', 5, 'text/html', { status: 201, encodedDataLength: 90 }));
  const result = invalid(events, /html.*responseReceived.*after.*terminal.*finished/i);
  assert.equal(rowFor(result, 'html').status, 201);
  assert.equal(result.bytes, 385);
  assert.equal(result.totals.loadingFinished, 290);
});

for (const [name, first, second, state] of [
  ['finish then failure', finished('html', 4, 180), failed('html', 5), 'finished'],
  ['failure then finish', failed('html', 4), finished('html', 5, 180), 'failed'],
  ['two distinct finishes', finished('html', 4, 180), finished('html', 5, 180), 'finished'],
  ['two distinct failures', failed('html', 4), failed('html', 5), 'failed'],
]) test(`NX297 rejects ${name}`, () => {
  const events = fixture();
  events[events.findIndex(e => e.params.requestId === 'html' && e.method === 'Network.loadingFinished')] = first;
  events.push(second);
  const result = invalid(events, new RegExp(`html.*loading(?:Finished|Failed).*after.*terminal.*${state}`, 'i'));
  assert.equal(result.inventory.filter(row => row.requestId === 'html').length, 1);
  assert.equal(result.bytes, 385);
  assert.ok(result.totals.loadingFinished <= 290, 'distinct terminal reports never add a second transfer');
});

for (const [method, timestamp] of [
  ['Network.responseReceived', 0.5], ['Network.dataReceived', 1.5], ['Network.loadingFinished', 2.5],
]) test(`NX297 rejects backward timestamps on ${method}`, () => {
  const events = fixture();
  events.find(e => e.params.requestId === 'html' && e.method === method).params.timestamp = timestamp;
  invalid(events, /html.*timestamp.*(?:backward|precedes)/i);
});

test('NX297 the timestamp high-water mark survives an earlier backward event', () => {
  const events = fixture();
  const index = events.findIndex(e => e.params.requestId === 'html' && e.method === 'Network.loadingFinished');
  events.splice(index, 0, data('html', 2.5, 1), data('html', 2.75, 2));
  const result = invalid(events, /html.*timestamp.*backward/i);
  assert.equal(result.reasons.filter(reason => /html.*timestamp.*backward/i.test(reason)).length, 1);
  assert.equal(rowFor(result, 'html').dataEvents, 3);
});

test('NX297 body before an explicit response is rejected without sorting into timestamp order', () => {
  const events = fixture();
  const index = events.findIndex(e => e.params.requestId === 'html' && e.method === 'Network.responseReceived');
  const [reply] = events.splice(index, 1);
  reply.params.timestamp = 3.5;
  events.splice(index + 1, 0, reply);
  invalid(events, /html.*dataReceived.*before.*response/i);
});

test('NX297 finish before response cannot be repaired by a later response', () => {
  const events = fixture();
  const index = events.findIndex(e => e.params.requestId === 'html');
  events.splice(index, 4, request('html', 1, '/index.html'), finished('html', 2, 80), response('html', 3, 'text/html'));
  const result = invalid(events, /html.*loadingFinished.*before.*response/i);
  assert.match(result.reasons.join('; '), /html.*responseReceived.*after.*terminal.*finished/i);
});

test('NX297 response, body and finish without a request retain explicit reasons', () => {
  for (const method of ['Network.responseReceived', 'Network.dataReceived', 'Network.loadingFinished']) {
    const events = fixture();
    const orphan = events.find(e => e.params.requestId === 'html' && e.method === method);
    events.splice(0, 4, orphan);
    invalid(events, /html.*no requestWillBeSent/);
  }
});

test('NX297 redirectResponse supplies the implicit response and closes only its prior hop', () => {
  const events = fixture();
  const index = events.findIndex(e => e.params.redirectResponse);
  events.splice(index, 0, response('redirect', 4.5, 'text/javascript', { status: 302 }));
  for (const input of [fixture(), events]) {
    const result = accountLoadEvents(input);
    assert.deepEqual(result.reasons, []);
    assert.equal(result.bytes, 385);
    assert.equal(result.totals.response, 335);
    assert.equal(result.totals.loadingFinished, 290);
    assert.deepEqual(result.inventory.filter(row => row.requestId === 'redirect').map(row => [row.id, row.status, row.bytes, row.type]), [
      ['page:redirect#0', 302, 5, 'JS'], ['page:redirect#1', 200, 30, 'JSON'],
    ]);
  }
});

test('NX297 redirect transitions validate the prior hop timestamp before creating a new hop', () => {
  const events = fixture();
  events.find(e => e.params.redirectResponse).params.timestamp = 3.5;
  invalid(events, /page:redirect#0.*timestamp.*backward/i);
});

for (const next of [data('entry', 5, 1, 'worker'), response('entry', 5, '', {}, 'worker'), finished('entry', 5, 87, 'worker')]) {
  test(`NX297 ${next.method} cannot revive a redirected worker alias`, () => {
    const events = fixture();
    events.push(request('entry', 1, '/entry.js'), response('entry', 2, 'text/javascript'), data('entry', 3, 7, 'worker'),
      request('entry', 4, '/next.js', { redirectResponse: { status: 302, encodedDataLength: 87 } }),
      response('entry', 4.5, 'text/javascript'), next);
    const result = invalid(events, /entry#0.*after.*terminal.*redirected/i);
    assert.equal(result.inventory.filter(row => row.requestId === 'entry').length, 2);
    assert.equal(result.inventory.find(row => row.id === 'page:entry#0').redirected, true);
  });
}

for (const terminal of [finished('html', 4, 180), failed('html', 4)]) {
  test(`NX297 ${terminal.method} cannot be followed by redirectResponse or bare ID reuse`, () => {
    for (const extra of [{}, { redirectResponse: { status: 302, encodedDataLength: 180 } }]) {
      const events = fixture();
      events[events.findIndex(e => e.params.requestId === 'html' && e.method === 'Network.loadingFinished')] = terminal;
      events.push(request('html', 5, '/new.js', extra));
      invalid(events, /html.*requestWillBeSent.*after.*terminal.*(?:finished|failed)/i);
    }
  });
}

for (const terminal of [finished('html', 4, 180), failed('html', 4)]) {
  test(`NX297 an unknown worker cannot hand off from ${terminal.method}`, () => {
    for (const next of [data('html', 5, 7, 'worker'), response('html', 5, '', {}, 'worker'),
      finished('html', 5, 180, 'worker'), failed('html', 5, 'worker')]) {
      const events = fixture();
      events[events.findIndex(e => e.params.requestId === 'html' && e.method === 'Network.loadingFinished')] = terminal;
      events.push(next);
      const result = invalid(events, /html.*handoff.*terminal.*(?:finished|failed)/i);
      assert.deepEqual(rowFor(result, 'html').sessions, ['page']);
      assert.equal(result.inventory.filter(row => row.requestId === 'html').length, 1);
      assert.equal(rowFor(result, 'html').bytes, 100);
    }
  });
}

test('NX297 ambiguous handoffs fail even when one independent request already terminated', () => {
  for (const terminate of [false, true]) {
    const events = fixture();
    events.push(request('entry', 1, '/page.js'), response('entry', 2, 'text/javascript'));
    if (terminate) events.push(finished('entry', 3, 80));
    events.push(request('entry', 1, '/worker.js', {}, 'worker'), response('entry', 2, 'text/javascript', {}, 'worker'),
      data('entry', 4, 7, 'unknown-worker'));
    const result = invalid(events, /entry.*ambiguous.*handoff/i);
    assert.deepEqual(result.inventory.filter(row => row.requestId === 'entry').map(row => row.sessions), [['page'], ['worker']]);
  }
});

test('NX297 an unambiguous active parent-to-worker handoff retains its response and bytes', () => {
  const events = fixture();
  events.push(request('entry', 1, '/entry.js'), response('entry', 2, 'text/javascript'),
    data('entry', 3, 7, 'worker'), finished('entry', 4, 87, 'worker'));
  const result = accountLoadEvents(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.bytes, 392);
  assert.deepEqual(rowFor(result, 'entry').sessions, ['page', 'worker']);
  assert.equal(result.inventory.filter(row => row.requestId === 'entry').length, 1);
});

test('NX297 handoff timestamps share the prior hop clock across sessions', () => {
  const events = fixture();
  events.push(request('entry', 1, '/entry.js'), response('entry', 3, 'text/javascript'),
    data('entry', 2, 7, 'worker'), finished('entry', 4, 87, 'worker'));
  invalid(events, /entry.*timestamp.*backward/i);
});

test('NX297 independent session requests with equal IDs keep independent lifecycles', () => {
  const events = fixture();
  events.push(request('html', 1, '/worker.js', {}, 'worker'), response('html', 2, 'text/javascript', {}, 'worker'),
    data('html', 3, 7, 'worker'), finished('html', 4, 87, 'worker'));
  const result = accountLoadEvents(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.bytes, 392);
  assert.equal(result.inventory.filter(row => row.requestId === 'html').length, 2);
});

test('NX297 identical raw events are deduplicated before lifecycle and timestamp validation', () => {
  const events = fixture();
  const repeated = events.filter(e => e.params.requestId === 'html' || e.params.redirectResponse);
  events.push(...structuredClone(repeated));
  const before = JSON.stringify(events);
  const result = accountLoadEvents(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.duplicates, repeated.length + 1);
  assert.equal(result.bytes, 385);
  assert.equal(result.totals.loadingFinished, 290);
  assert.equal(JSON.stringify(events), before);
});

test('NX297 distinct equal chunks before termination remain separate observations', () => {
  const events = fixture();
  const index = events.findIndex(e => e.params.requestId === 'body' && e.params.timestamp === 10);
  events.splice(index, 0, data('body', 9.5, 50));
  const result = accountLoadEvents(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.bytes, 435);
  assert.equal(result.duplicates, 1);
});

test('NX297 valid partial downloads spanning cutoff preserve every byte and type total', () => {
  const events = fixture();
  const result = accountLoadEvents(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.cutoff, 10);
  assert.equal(result.bytes, 385);
  assert.deepEqual(result.byType, { JS: 5, GLB: 250, image: 0, audio: 0, font: 0, JSON: 30, 'CSS-HTML': 100, other: 0 });
  assert.deepEqual(result.totals, { dataReceived: 385, postCutoffDataReceived: 942, response: 335, responseAfterCutoff: 80,
    loadingFinished: 290, loadingFinishedAfterCutoff: 1352, excludedMarker: 777 });
  assert.equal(rowFor(result, 'body').partialAtCutoff, true);
  assert.equal(rowFor(result, 'body').bytes, 250);
  assert.equal(rowFor(result, 'body').postCutoffBytes, 900);
  const partial = accountLoadEvents(events.filter(e => e.params.requestId !== 'body' || e.params.timestamp <= 10));
  assert.deepEqual(partial.reasons, []);
  assert.equal(partial.bytes, 385);
  assert.equal(rowFor(partial, 'body').partialAtCutoff, true);
  assert.equal(rowFor(partial, 'body').finished, false);
});

test('NX297 generated URL sentinel totals and cache notifications retain their accounting rules', () => {
  const events = fixture();
  for (const [id, url] of [['blob', 'blob:http://127.0.0.1:8177/self-made'], ['inline', 'data:text/javascript,void%200']]) {
    const generated = request(id, 1, '/unused'); generated.params.request.url = url;
    events.push(generated, response(id, 2, 'text/javascript', { encodedDataLength: -1, fromDiskCache: true, fromServiceWorker: true }),
      data(id, 3, 0), finished(id, 4, -1), event('requestServedFromCache', { requestId: id }));
  }
  const result = accountLoadEvents(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.bytes, 385);
  assert.deepEqual(result.generatedRows, { data: 1, blob: 1, bytes: 0, cached: 2, fromServiceWorker: 2 });
  assert.equal(rowFor(result, 'blob').loadingFinishedEncoded, null);
  assert.equal(rowFor(result, 'inline').responseEncoded, null);
  events.push(event('requestServedFromCache', { requestId: 'late' }));
  invalid(events, /late.*cached response/);
});

test('NX297 missing and nonfinite event timestamps cannot bypass lifecycle checks', () => {
  for (const timestamp of [undefined, NaN, Infinity, -1]) {
    const events = fixture();
    events.find(e => e.params.requestId === 'html' && e.method === 'Network.dataReceived').params.timestamp = timestamp;
    invalid(events, /html.*missing\/invalid timestamp/);
  }
});
