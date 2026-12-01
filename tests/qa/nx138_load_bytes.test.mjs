import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLoadBytes, accountLoadEvents, accountingEvent, playableStep, byteType, TRANSFER, BYTE_TYPES } from '../../tools/qa/load_bytes.mjs';

const table = n => Object.fromEntries(['T1', 'T2M', 'T3'].map(p => [p, { bytes: n }]));
const meta = { assetsSha: 'a'.repeat(40), transfer: TRANSFER, browser: { name: 'fixture', version: '1' },
  config: { viewport: { width: 1280, height: 720 }, dpr: 1, seed: 138, flags: ['software'], storage: 'fresh', weather: 'clear', route: '/index.html' } };
const snapshot = (n, metadata = meta) => ({ profiles: table(n), meta: metadata });

test('NX138 baseline 10% lower fails; equality, exactly +5%, and +5% +1 byte are distinguished', () => {
  assert.equal(checkLoadBytes(table(1000), table(900)).ok, false);
  assert.deepEqual(checkLoadBytes(table(1000), table(1000)), { ok: true, reasons: [] });
  assert.equal(checkLoadBytes(table(1050), table(1000)).ok, true);
  assert.equal(checkLoadBytes(table(1051), table(1000)).ok, false);
  assert.equal(checkLoadBytes(table(21), table(20)).ok, true);
  assert.equal(checkLoadBytes(table(22), table(20)).ok, false);
  assert.equal(checkLoadBytes(table(1.155), table(1.1)).ok, true);
  assert.equal(checkLoadBytes(table(0), table(0)).ok, true);
  assert.equal(checkLoadBytes(table(1), table(0)).ok, false);
  assert.equal(checkLoadBytes(table(1001), table(1000), 0).ok, false);
});

test('NX138 both tables and snapshot profiles are accepted without mutation', () => {
  const input = Object.freeze({ profiles: Object.freeze(table(1000)), meta: Object.freeze(meta) });
  const before = JSON.stringify(input);
  assert.equal(checkLoadBytes(input, table(1000)).ok, true);
  assert.equal(checkLoadBytes(table(1000), input).ok, true);
  assert.equal(checkLoadBytes(input, input).ok, true);
  assert.equal(JSON.stringify(input), before);
});

test('NX138 rejects every invalid byte value on either side, missing profiles and invalid margins', () => {
  for (const value of [undefined, null, NaN, Infinity, -Infinity, -1, '1000', false, {}, []]) {
    assert.equal(checkLoadBytes(table(value), table(1000)).ok, false, `measurement ${String(value)}`);
    assert.equal(checkLoadBytes(table(1000), table(value)).ok, false, `baseline ${String(value)}`);
  }
  for (const profile of ['T1', 'T2M', 'T3']) {
    const missing = table(1000); delete missing[profile];
    assert.equal(checkLoadBytes(missing, table(1000)).ok, false);
    assert.equal(checkLoadBytes(table(1000), { profiles: missing }).ok, false);
  }
  for (const missing of [undefined, null, {}, { profiles: {} }]) assert.equal(checkLoadBytes(missing, table(1000)).ok, false);
  for (const margin of [NaN, Infinity, -1, null, '0.05']) assert.equal(checkLoadBytes(table(1), table(1), margin).ok, false);
});

test('NX138 metadata compares only when both sides carry it; only provenance volatility is ignored', () => {
  assert.equal(checkLoadBytes(snapshot(1000), table(1000)).ok, true);
  assert.equal(checkLoadBytes(table(1000), snapshot(1000)).ok, true);
  assert.equal(checkLoadBytes(snapshot(1000), snapshot(1000)).ok, true);
  assert.equal(checkLoadBytes(snapshot(1000, null), snapshot(1000)).ok, true);
  const volatile = { ...meta, sourceSha: 'new', captureId: 'new', timestamp: 'today' };
  assert.equal(checkLoadBytes(snapshot(1000, volatile), snapshot(1000, { ...meta, sourceSha: 'old', captureId: 'old', timestamp: 'yesterday' })).ok, true);
  const reordered = { config: { ...meta.config }, browser: { version: '1', name: 'fixture' }, transfer: TRANSFER, assetsSha: meta.assetsSha };
  assert.equal(checkLoadBytes(snapshot(1000, reordered), snapshot(1000)).ok, true);
  for (const changed of [
    { ...meta, assetsSha: 'b'.repeat(40) }, { ...meta, transfer: 'production' },
    { ...meta, browser: { ...meta.browser, version: '2' } },
    ...Object.keys(meta.config).map(key => ({ ...meta, config: { ...meta.config, [key]: 'different' } })),
  ]) assert.equal(checkLoadBytes(snapshot(1000, changed), snapshot(1000)).ok, false);
});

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
function fixture() {
  const partial = data('body', 10, 50);
  return [
    request('html', 1, '/index.html'), response('html', 2, 'text/html'), data('html', 3, 100), finished('html', 4, 180),
    request('body', 2, '/assets/self_made.glb'), response('body', 3, 'model/gltf-binary'), data('body', 9, 200), partial, structuredClone(partial),
    request('redirect', 2, '/old.js'), data('redirect', 4, 5),
    request('redirect', 5, '/fixture.json', { redirectResponse: { status: 302, mimeType: 'text/javascript', encodedDataLength: 95 } }),
    response('redirect', 6, 'application/json'), data('redirect', 8, 30), finished('redirect', 9, 110),
    request('marker', 10, '/__nyd_cutoff'), response('marker', 10.1, '', { status: 204 }),
    // A deliberately nonzero marker chunk proves exclusion uses the same path.
    data('marker', 10.15, 777), finished('marker', 10.2, 80),
    data('body', 11, 900), finished('body', 12, 1230),
    request('late', 14, '/later.png'), response('late', 14.1, 'image/png'), data('late', 15, 42), finished('late', 16, 122),
  ];
}

test('NX138 deterministic CDP cutoff includes partial and equality chunks, excludes post-cutoff and marker bytes', () => {
  const result = accountLoadEvents(fixture());
  assert.deepEqual(result.reasons, []);
  assert.equal(result.ok, true);
  assert.equal(result.cutoff, 10);
  assert.equal(result.bytes, 385);
  assert.equal(result.totals.dataReceived, 385);
  assert.equal(result.totals.postCutoffDataReceived, 942);
  assert.equal(result.totals.excludedMarker, 777);
  assert.equal(result.totals.loadingFinished, 290);
  assert.equal(result.totals.loadingFinishedAfterCutoff, 1352);
  assert.equal(result.totals.response, 335);
  assert.equal(result.totals.responseAfterCutoff, 80);
  assert.deepEqual(result.byType, { JS: 5, GLB: 250, image: 0, audio: 0, font: 0, JSON: 30, 'CSS-HTML': 100, other: 0 });
  assert.equal(Object.values(result.byType).reduce((sum, n) => sum + n, 0), result.bytes);
  const body = result.inventory.find(row => row.requestId === 'body');
  assert.equal(body.partialAtCutoff, true);
  assert.equal(body.loadingFinishedEncoded, 1230);
  assert.equal(body.bytes, 250);
});

test('NX138 duplicate events are counted once, but equal chunks at different timestamps remain distinct', () => {
  const events = fixture(); events.splice(events.findIndex(e => e.method === 'Network.dataReceived' && e.params.requestId === 'body' && e.params.timestamp === 9) + 1, 0, data('body', 9.5, 50));
  const result = accountLoadEvents(events);
  assert.equal(result.ok, true);
  assert.equal(result.duplicates, 1);
  assert.equal(result.bytes, 435);
});

test('NX138 reused redirect request IDs retain distinct hop and type identities', () => {
  const result = accountLoadEvents(fixture());
  const hops = result.inventory.filter(row => row.requestId === 'redirect');
  assert.deepEqual(hops.map(row => [row.id, row.status, row.bytes, row.type]), [
    ['page:redirect#0', 302, 5, 'JS'], ['page:redirect#1', 200, 30, 'JSON'],
  ]);
  assert.equal(hops[0].redirected, true);
  assert.equal(hops[0].partialAtCutoff, false);
  const missingPriorHop = fixture().filter(e => !(e.params.requestId === 'redirect' && e.params.timestamp < 5));
  assert.equal(accountLoadEvents(missingPriorHop).ok, false);
});

test('NX138 response reconciliation never doubles redirect response observations or finished totals', () => {
  const events = fixture();
  const redirectIndex = events.findIndex(e => e.params.redirectResponse);
  events.splice(redirectIndex, 0, response('redirect', 4.5, 'text/javascript', { status: 302, encodedDataLength: 80 }));
  const result = accountLoadEvents(events);
  assert.equal(result.ok, true);
  assert.equal(result.bytes, 385);
  assert.equal(result.totals.response, 335);
  assert.equal(result.totals.loadingFinished, 290);
  events.push(finished('html', 4.1, 180));
  const doubleFinished = accountLoadEvents(events);
  assert.equal(doubleFinished.ok, false);
  assert.equal(doubleFinished.totals.loadingFinished, 290);
});

test('NX138 explicit zero encoded bytes are valid; a missing byte field or overflowing sum is not', () => {
  const events = fixture();
  events.push(request('zero', 1, '/zero.bin'), response('zero', 2, '', { encodedDataLength: 0 }),
    event('dataReceived', { requestId: 'zero', timestamp: 3, dataLength: 20, encodedDataLength: 0 }), finished('zero', 4, 0));
  assert.equal(accountLoadEvents(events).ok, true);
  assert.equal(accountLoadEvents(events).bytes, 385);
  const missing = structuredClone(events);
  delete missing.find(e => e.params.requestId === 'zero' && e.method === 'Network.dataReceived').params.encodedDataLength;
  assert.equal(accountLoadEvents(missing).ok, false);
  const overflow = fixture(); overflow.push(data('body', 9.1, Number.MAX_VALUE), data('body', 9.2, Number.MAX_VALUE));
  assert.equal(accountLoadEvents(overflow).ok, false);
});

test('NX138 page and worker sessions with the same request ID cannot alias', () => {
  const events = fixture();
  events.push(request('html', 1, '/worker.js', {}, 'worker'), response('html', 2, 'text/javascript', {}, 'worker'),
    data('html', 3, 7, 'worker'), finished('html', 4, 87, 'worker'));
  const result = accountLoadEvents(events);
  assert.equal(result.ok, true);
  assert.equal(result.bytes, 392);
  assert.equal(result.inventory.filter(row => row.requestId === 'html').length, 2);
});

test('NX138 worker entry completion can hand off from the page session without losing or doubling bytes', () => {
  const events = fixture();
  events.push(request('entry', 1, '/entry.js'), response('entry', 2, 'text/javascript'),
    data('entry', 3, 7, 'worker'), finished('entry', 4, 87, 'worker'));
  const result = accountLoadEvents(events);
  assert.equal(result.ok, true, result.reasons.join(';'));
  assert.equal(result.bytes, 392);
  assert.equal(result.inventory.filter(row => row.requestId === 'entry').length, 1);
  assert.deepEqual(result.inventory.find(row => row.requestId === 'entry').sessions, ['page', 'worker']);
  const ambiguous = fixture();
  ambiguous.push(request('entry', 1, '/page.js'), request('entry', 1, '/worker.js', {}, 'worker'),
    data('entry', 3, 7, 'unknown-worker'));
  assert.equal(accountLoadEvents(ambiguous).ok, false);
});

test('NX138 generated Blob modules retain unavailable HTTP totals and contribute no loopback transfer', () => {
  const events = fixture();
  const blob = request('generated', 1, '/unused');
  blob.params.request.url = 'blob:http://127.0.0.1:8177/self-made';
  events.push(blob, response('generated', 2, 'text/javascript', { encodedDataLength: -1 }),
    data('generated', 3, 0, 'worker'), finished('generated', 4, -1, 'worker'));
  const result = accountLoadEvents(events);
  assert.equal(result.ok, true, result.reasons.join(';'));
  assert.equal(result.bytes, 385);
  const row = result.inventory.find(row => row.requestId === 'generated');
  assert.equal(row.responseEncoded, null);
  assert.equal(row.loadingFinishedEncoded, null);
  assert.match(row.unsupportedReason, /generated.*HTTP/i);
  const http = structuredClone(events);
  http.find(e => e.params.requestId === 'generated' && e.params.request).params.request.url = 'http://127.0.0.1:8177/real.js';
  assert.equal(accountLoadEvents(http).ok, false);
  const unexpectedTransfer = structuredClone(events);
  unexpectedTransfer.find(e => e.params.requestId === 'generated' && e.method === 'Network.dataReceived').params.encodedDataLength = 1;
  assert.equal(accountLoadEvents(unexpectedTransfer).ok, false);
});

test('NX138 an empty HTTP body needs no data event when response and finished totals prove zero body bytes', () => {
  const events = fixture();
  events.push(request('empty', 1, '/empty.css'), response('empty', 2, 'text/css', { encodedDataLength: 171 }), finished('empty', 3, 171));
  assert.equal(accountLoadEvents(events).ok, true);
  assert.equal(accountLoadEvents(events).bytes, 385);
  events.find(e => e.params.requestId === 'empty' && e.method === 'Network.loadingFinished').params.encodedDataLength++;
  assert.equal(accountLoadEvents(events).ok, false);
});

test('NX138 cached, prefetch, SW, 404 and failed requests fail closed', () => {
  for (const flag of ['fromDiskCache', 'fromPrefetchCache', 'fromServiceWorker']) {
    const events = fixture();
    events.find(e => e.method === 'Network.responseReceived' && e.params.requestId === 'html').params.response[flag] = true;
    assert.equal(accountLoadEvents(events).ok, false, flag);
  }
  const cached = fixture(); cached.push(event('requestServedFromCache', { requestId: 'html' }));
  assert.match(accountLoadEvents(cached).reasons.join(';'), /cached/);
  const missing = fixture(); missing.find(e => e.method === 'Network.responseReceived' && e.params.requestId === 'html').params.response.status = 404;
  assert.match(accountLoadEvents(missing).reasons.join(';'), /HTTP 404/);
  const failed = fixture(); failed.push(event('loadingFailed', { requestId: 'body', timestamp: 11, errorText: 'fixture failure' }));
  assert.match(accountLoadEvents(failed).reasons.join(';'), /fixture failure/);
});

test('NX138 cached data/blob rows before and after cutoff are reported as zero-byte generated rows', () => {
  for (const start of [1, 11]) {
    const events = fixture();
    for (const [id, url] of [
      ['inline', 'data:image/svg+xml,%3Csvg%2F%3E'],
      ['blob', 'blob:http://127.0.0.1:8177/self-made'],
    ]) {
      const generated = request(id, start, '/unused');
      generated.params.request.url = url;
      events.push(generated, event('requestServedFromCache', { requestId: id }),
        response(id, start + 1, 'image/svg+xml', { encodedDataLength: 0,
          fromDiskCache: true, fromPrefetchCache: true, fromServiceWorker: true }),
        data(id, start + 2, 0), finished(id, start + 3, 0));
    }
    const result = accountLoadEvents(events);
    assert.equal(result.ok, true, result.reasons.join(';'));
    assert.equal(result.bytes, 385);
    assert.deepEqual(result.byType, accountLoadEvents(fixture()).byType);
    assert.deepEqual(result.generatedRows, { data: 1, blob: 1, bytes: 0, cached: 2, fromServiceWorker: 2 });
    assert.equal(result.inventory.filter(row => row.generated).every(row => !row.captureHttp), true);
  }
});

test('NX138 cache/SW gate applies only to HTTP(S) rows of the cutoff marker origin', () => {
  for (const scheme of ['http:', 'https:']) {
    const events = fixture();
    for (const e of events) if (e.params.request) e.params.request.url = e.params.request.url.replace('http:', scheme);
    const own = request('own', 11, '/cached.png');
    own.params.request.url = `${scheme}//127.0.0.1:8177/cached.png`;
    const elsewhere = structuredClone(own);
    elsewhere.params.requestId = 'elsewhere';
    elsewhere.params.request.url = `${scheme}//127.0.0.1:8178/cached.png`;
    events.push(elsewhere, response('elsewhere', 12, 'image/png', { fromDiskCache: true, fromServiceWorker: true }),
      data('elsewhere', 13, 0), finished('elsewhere', 14, 80));
    assert.equal(accountLoadEvents(events).ok, true);
    events.push(own, response('own', 12, 'image/png', { fromDiskCache: true, fromServiceWorker: true }),
      data('own', 13, 0), finished('own', 14, 80));
    const result = accountLoadEvents(events);
    assert.equal(result.captureOrigin, `${scheme}//127.0.0.1:8177`);
    assert.equal(result.ok, false);
    assert.match(result.reasons.join(';'), /own.*cached response/);
    assert.match(result.reasons.join(';'), /own.*fromServiceWorker/);
    assert.equal(result.reasons.some(reason => /elsewhere/.test(reason)), false);
  }
});

test('NX138 post-cutoff HTTP cache notifications still reject the capture', () => {
  const events = fixture();
  events.push(event('requestServedFromCache', { requestId: 'late' }));
  const result = accountLoadEvents(events);
  assert.equal(result.bytes, 385);
  assert.equal(result.ok, false);
  assert.match(result.reasons.join(';'), /late.*cached response/);
});

test('NX138 generated encoded bytes still fail on either side of cutoff', () => {
  for (const timestamp of [3, 13]) for (const url of ['data:image/svg+xml,%3Csvg%2F%3E', 'blob:http://127.0.0.1:8177/self-made']) {
    const events = fixture(), generated = request('generated', timestamp - 2, '/unused');
    generated.params.request.url = url;
    events.push(generated, response('generated', timestamp - 1, 'image/svg+xml', { encodedDataLength: 0 }),
      data('generated', timestamp, 1), finished('generated', timestamp + 1, 0));
    const result = accountLoadEvents(events);
    assert.equal(result.ok, false);
    assert.match(result.reasons.join(';'), /generated.*unexpected encoded transfer bytes/);
    if (timestamp > 10) assert.equal(result.bytes, 385);
  }
});

test('NX138 missing accounting, invalid event byte lengths and bad timestamps cannot produce green', () => {
  for (const invalid of [undefined, NaN, Infinity, -1, '100']) {
    const events = fixture();
    events.find(e => e.method === 'Network.dataReceived' && e.params.requestId === 'html').params.encodedDataLength = invalid;
    assert.equal(accountLoadEvents(events).ok, false);
  }
  const noData = fixture().filter(e => !(e.method === 'Network.dataReceived' && e.params.requestId === 'html'));
  assert.match(accountLoadEvents(noData).reasons.join(';'), /no dataReceived/);
  const noRequest = fixture().filter(e => !(e.method === 'Network.requestWillBeSent' && e.params.requestId === 'html'));
  assert.match(accountLoadEvents(noRequest).reasons.join(';'), /no requestWillBeSent/);
  const noResponse = fixture().filter(e => !(e.method === 'Network.responseReceived' && e.params.requestId === 'html'));
  assert.match(accountLoadEvents(noResponse).reasons.join(';'), /finished without response/);
  const noTimestamp = fixture(); noTimestamp.find(e => e.method === 'Network.dataReceived' && e.params.requestId === 'html').params.timestamp = undefined;
  assert.equal(accountLoadEvents(noTimestamp).ok, false);
  const wrongHop = fixture(); wrongHop.push(data('redirect', 4.5, 1));
  assert.match(accountLoadEvents(wrongHop).reasons.join(';'), /precedes redirect hop/);
});

test('NX138 a partial body still requires response accounting before its bytes can pass', () => {
  // An unfinished request is valid at cutoff, but losing its response is not.
  const partial = fixture().filter(e => e.params.requestId !== 'body' ||
    !['Network.loadingFinished', 'Network.dataReceived'].includes(e.method) || e.params.timestamp <= 10);
  assert.equal(accountLoadEvents(partial).ok, true);
  const missingResponse = partial.filter(e => !(e.params.requestId === 'body' && e.method === 'Network.responseReceived'));
  const result = accountLoadEvents(missingResponse);
  assert.equal(result.ok, false);
  assert.match(result.reasons.join(';'), /body.*(?:response accounting|without response)/);
});

test('NX138 cutoff must be the unique successful uncached 204 marker request timestamp', () => {
  assert.equal(accountLoadEvents(fixture(), 10).ok, true);
  assert.equal(accountLoadEvents(fixture(), 9.99).ok, false);
  assert.equal(accountLoadEvents(fixture(), NaN).ok, false);
  assert.equal(accountLoadEvents([]).ok, false);
  assert.equal(accountLoadEvents(fixture().filter(e => e.params.requestId !== 'marker')).ok, false);
  for (const changed of [{ status: 200 }, { fromDiskCache: true }, { fromServiceWorker: true }]) {
    const events = fixture();
    Object.assign(events.find(e => e.method === 'Network.responseReceived' && e.params.requestId === 'marker').params.response, changed);
    assert.equal(accountLoadEvents(events).ok, false);
  }
  const duplicateMarker = fixture(); duplicateMarker.push(request('marker2', 10.5, '/__nyd_cutoff'));
  assert.equal(accountLoadEvents(duplicateMarker).ok, false);
});

test('NX138 all eight type groups account through the CLI accounting function', () => {
  const paths = ['/module.js', '/model.glb', '/image.ktx2', '/sound.opus', '/font.woff2', '/data.json', '/index.html', '/blob.bin'];
  const events = [request('marker', 10, '/__nyd_cutoff'), response('marker', 10.1, '', { status: 204 }), finished('marker', 10.2, 80)];
  paths.forEach((pathname, index) => events.push(request(String(index), 1, pathname), response(String(index), 2), data(String(index), 3, 100), finished(String(index), 4, 180)));
  const result = accountLoadEvents(events);
  assert.equal(result.ok, true);
  assert.equal(result.bytes, 800);
  assert.deepEqual(result.byType, Object.fromEntries(BYTE_TYPES.map(type => [type, 100])));
  assert.equal(byteType('/untyped', 'image/png'), 'image');
  assert.equal(byteType('/untyped', 'text/css'), 'CSS-HTML');
});

test('NX138 playable cutoff requires world event, hidden title, frame game context and successful enabled readiness', () => {
  let state = playableStep({}, { kind: 'frame', context: true });
  assert.equal(state.cutoffFrame, null); // __hp or DOM readiness alone is insufficient.
  state = playableStep(state, { kind: 'world' });
  state = playableStep(state, { kind: 'title', hidden: true });
  state = playableStep(state, { kind: 'frame', context: true });
  assert.equal(state.cutoffFrame, null);
  state = playableStep(state, { kind: 'ready', enabled: true });
  assert.equal(state.armedFrame, 2);
  assert.equal(state.cutoffFrame, null);
  state = playableStep(state, { kind: 'frame', context: true });
  assert.equal(state.cutoffFrame, 3);
  assert.equal(playableStep(state, { kind: 'frame', context: true }).cutoffFrame, 3);
});

test('NX138 missing world/title/context and rejected or disabled v2 readiness never arm a cutoff', () => {
  const prerequisites = [{ kind: 'world' }, { kind: 'title', hidden: true }, { kind: 'ready', enabled: true }];
  for (let omit = 0; omit < 3; omit++) {
    let state = playableStep({}, { kind: 'frame', context: true });
    prerequisites.filter((_, i) => i !== omit).forEach(event => { state = playableStep(state, event); });
    for (let i = 0; i < 3; i++) state = playableStep(state, { kind: 'frame', context: true });
    assert.equal(state.cutoffFrame, null);
  }
  for (const bad of [{ kind: 'ready', enabled: false }, { kind: 'rejected', reason: 'owner fixture rejection' }]) {
    let state = {};
    [...prerequisites, bad, { kind: 'frame', context: true }, { kind: 'frame', context: true }].forEach(event => { state = playableStep(state, event); });
    assert.equal(state.cutoffFrame, null);
    assert.equal(typeof state.error, 'string');
  }
  let state = {};
  [...prerequisites, { kind: 'frame', context: false }, { kind: 'frame', context: false }].forEach(event => { state = playableStep(state, event); });
  assert.equal(state.cutoffFrame, null);
});

test('NX138 readiness may settle before world-started; the first subsequent frame still wins', () => {
  let state = {};
  [{ kind: 'frame', context: true }, { kind: 'ready', enabled: true }, { kind: 'title', hidden: true }, { kind: 'world' }]
    .forEach(event => { state = playableStep(state, event); });
  assert.equal(state.armedFrame, 1);
  assert.equal(playableStep(state, { kind: 'frame', context: true }).cutoffFrame, 2);
});

test('NX138 reducer is immutable and raw evidence preserves timestamps without headers or bodies', () => {
  const original = Object.freeze({ frames: 4 });
  assert.equal(playableStep(original, { kind: 'frame', context: true }).frames, 5);
  assert.equal(original.frames, 4);
  const projected = accountingEvent('Network.responseReceived', { requestId: 'test', timestamp: 123.456,
    response: { status: 200, mimeType: 'text/javascript', encodedDataLength: 80, headers: { 'fixture-header': 'self-made' } },
    request: { url: 'http://127.0.0.1/test.js', method: 'GET', postData: 'self-made fixture', headers: {} } });
  assert.equal(projected.params.timestamp, 123.456);
  assert.equal(projected.params.response.encodedDataLength, 80);
  assert.equal('headers' in projected.params.response, false);
  assert.equal('headers' in projected.params.request, false);
  assert.equal('postData' in projected.params.request, false);
});
