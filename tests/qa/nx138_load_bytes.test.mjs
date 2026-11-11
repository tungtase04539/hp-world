import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
// The override lets the exact owned regression run externally against a clean
// pinned base tree, without adding the new tool to that tree.
const toolURL = process.env.NYD_REPO_ROOT
  ? pathToFileURL(path.join(process.env.NYD_REPO_ROOT, 'tools/qa/load_bytes.mjs'))
  : new URL('../../tools/qa/load_bytes.mjs', import.meta.url);
const { checkLoadBytes, accountLoadBytes, TRANSFER, BYTE_TYPES } = await import(toolURL.href);

const table = bytes => Object.fromEntries(['T1', 'T2M', 'T3'].map(profile => [profile, { bytes }]));
const meta = { assetsSha: 'a'.repeat(40), transfer: TRANSFER, browser: { name: 'fixture', version: '1' },
  config: { viewport: { width: 1280, height: 720 }, dpr: 1, seed: 314159, serviceWorkers: 'block', flags: ['software'] } };

test('NX138 baseline 10 percent lower fails; equality and exactly +5 percent pass', () => {
  assert.equal(checkLoadBytes(table(1000), table(900)).ok, false);
  assert.deepEqual(checkLoadBytes(table(1000), table(1000)), { ok: true, reasons: [] });
  assert.equal(checkLoadBytes(table(1050), table(1000)).ok, true);
  assert.equal(checkLoadBytes(table(1051), table(1000)).ok, false);
  assert.equal(checkLoadBytes(table(0), table(0)).ok, true);
  assert.equal(checkLoadBytes(table(1), table(0)).ok, false);
  assert.equal(checkLoadBytes(table(1001), table(1000), 0).ok, false);
  assert.equal(checkLoadBytes(table(1100), table(1000), 0.1).ok, true);
});

test('tables and snapshots accept all three profiles and reject invalid bytes on either side', () => {
  assert.equal(checkLoadBytes({ profiles: table(1000) }, table(1000)).ok, true);
  assert.equal(checkLoadBytes(table(1000), { profiles: table(1000) }).ok, true);
  for (const invalid of [NaN, Infinity, -Infinity, -1, undefined, null, '1000']) {
    assert.equal(checkLoadBytes(table(invalid), table(1000)).ok, false, `measurement ${invalid}`);
    assert.equal(checkLoadBytes(table(1000), table(invalid)).ok, false, `baseline ${invalid}`);
  }
  for (const invalid of [undefined, null, {}, { T1: { bytes: 1000 } }, { profiles: {} }]) {
    assert.equal(checkLoadBytes(invalid, table(1000)).ok, false);
    assert.equal(checkLoadBytes(table(1000), invalid).ok, false);
  }
  for (const margin of [-1, NaN, Infinity, null, '0.05']) assert.equal(checkLoadBytes(table(1), table(1), margin).ok, false);
});

test('metadata compares only when both present; provenance changes and object key order are immaterial', () => {
  const a = { profiles: table(1000), meta };
  assert.equal(checkLoadBytes(a, table(1000)).ok, true);
  assert.equal(checkLoadBytes(table(1000), a).ok, true);
  const b = { ...table(1000), sourceSha: 'different', meta: {
    timestamp: 'later', captureId: 'independent', sourceSha: 'another', config: { ...meta.config },
    browser: { version: '1', name: 'fixture' }, transfer: TRANSFER, assetsSha: meta.assetsSha,
  } };
  const before = structuredClone([a, b]);
  assert.equal(checkLoadBytes(a, b).ok, true);
  assert.deepEqual([a, b], before, 'verdict is pure');
  for (const [key, value] of [['assetsSha', 'b'.repeat(40)], ['transfer', 'different'], ['browser', { name: 'fixture', version: '2' }],
    ['config', { ...meta.config, seed: 1 }], ['config', { ...meta.config, dpr: 2 }], ['config', { ...meta.config, flags: ['hardware'] }]]) {
    assert.equal(checkLoadBytes(a, { ...b, meta: { ...meta, [key]: value } }).ok, false, key);
  }
  assert.equal(checkLoadBytes(a, { ...b, meta: null }).ok, false);
});

const origin = 'http://127.0.0.1:8177';
const event = (method, params, session = 'page') => ({ method: `Network.${method}`, params, session });
const request = (requestId, pathname, timestamp, extra = {}) => event('requestWillBeSent', {
  requestId, timestamp, wallTime: 1700000000 + timestamp, request: { url: origin + pathname }, ...extra,
});
const response = (requestId, timestamp, extra = {}) => event('responseReceived', { requestId, timestamp,
  response: { status: 200, mimeType: 'application/octet-stream', encodedDataLength: 20, ...extra } });
const data = (requestId, timestamp, encodedDataLength) => event('dataReceived', { requestId, timestamp, encodedDataLength, dataLength: encodedDataLength });
const finished = (requestId, timestamp, encodedDataLength) => event('loadingFinished', { requestId, timestamp, encodedDataLength });
function fixture() {
  const first = data('js', 2, 100);
  return [
    request('js', '/js/example.js', 1), response('js', 1.1), first, { ...first, session: 'duplicate-delivery' },
    request('redirect', '/redirect', 1.2), data('redirect', 3, 5),
    request('redirect', '/assets/model.glb', 4, { redirectResponse: { status: 302, mimeType: 'text/plain', encodedDataLength: 25 } }),
    response('redirect', 4.1), data('redirect', 5, 50), finished('redirect', 6, 70),
    request('css', '/css/example.css', 6.1), response('css', 6.2, { headers: { 'content-length': '30' } }), data('css', 7, 30), finished('css', 8, 50),
    request('partial', '/assets/example.png', 8.1), response('partial', 8.2), data('partial', 9, 25),
    request('marker', '/__nyd_cutoff', 10), response('marker', 10.01, { status: 204 }), data('marker', 10.02, 7), finished('marker', 10.03, 27),
    data('js', 11, 300), finished('js', 12, 420), data('partial', 11.1, 40), finished('partial', 12.1, 85),
    request('post', '/content/post.json', 10.5), response('post', 10.6), data('post', 11.5, 200), finished('post', 12.5, 220),
  ];
}

test('deterministic CLI accounting path: partial bytes, inclusive cutoff, duplicates, redirects, post-cutoff and excluded marker', () => {
  const events = fixture(), before = structuredClone(events), result = accountLoadBytes(events);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.ok, true);
  assert.equal(result.cutoff, 10, 'uses CDP monotonic request timestamp, never wallTime');
  assert.equal(result.bytes, 210);
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.byType, { JS: 100, GLB: 50, image: 25, audio: 0, font: 0, JSON: 0, 'CSS-HTML': 30, other: 5 });
  assert.equal(result.reconciliation.postCutoffBytes, 540);
  assert.equal(result.reconciliation.excludedMarkerBytes, 7);
  assert.equal(result.reconciliation.dataReceivedTotal, 750);
  assert.equal(result.reconciliation.loadingFinishedEncodedTotal, 625, 'diagnostic completion totals are not added');
  assert.equal(result.inventory.filter(row => row.requestId === 'redirect').length, 2);
  assert.equal(new Set(result.inventory.map(row => row.id)).size, result.inventory.length);
  assert.equal(result.inventory.find(row => row.requestId === 'partial').partialAtCutoff, true);
  assert.equal(result.inventory.find(row => row.requestId === 'js').bytes, 100);
  assert.deepEqual(events, before, 'accounting replay is pure');
  const inclusive = fixture(); inclusive.splice(16, 0, data('partial', 10, 1));
  assert.equal(accountLoadBytes(inclusive).bytes, 211, 'data exactly at cutoff is included');
});

test('cache, service worker, 404 and failed requests fail closed even if byte sums look plausible', () => {
  for (const field of ['fromDiskCache', 'fromServiceWorker', 'fromPrefetchCache']) {
    const events = fixture(); events[1].params.response[field] = true;
    assert.equal(accountLoadBytes(events).ok, false, field);
  }
  const served = fixture(); served.splice(2, 0, event('requestServedFromCache', { requestId: 'js' }));
  assert.equal(accountLoadBytes(served).ok, false);
  const missing = fixture(); missing[1].params.response.status = 404;
  assert.equal(accountLoadBytes(missing).ok, false);
  const failed = fixture(); failed.push(event('loadingFailed', { requestId: 'partial', timestamp: 9.5, errorText: 'fixture failed' }));
  assert.equal(accountLoadBytes(failed).ok, false);
});

test('missing/orphan/invalid accounting and invalid cutoff are detected', () => {
  const withoutData = fixture().filter(row => !(row.method === 'Network.dataReceived' && row.params.requestId === 'css'));
  assert.equal(accountLoadBytes(withoutData).ok, false);
  const noMarker = fixture().filter(row => row.params.requestId !== 'marker');
  assert.equal(accountLoadBytes(noMarker).ok, false);
  assert.equal(accountLoadBytes([...fixture(), request('marker2', '/__nyd_cutoff', 10.1)]).ok, false);
  assert.equal(accountLoadBytes([data('orphan', 1, 10), ...fixture()]).ok, false);
  for (const value of [undefined, -1, NaN, Infinity]) {
    const invalid = fixture(); invalid[2].params.encodedDataLength = value;
    assert.equal(accountLoadBytes(invalid).ok, false);
  }
  const markerFailure = fixture(); markerFailure.find(row => row.method === 'Network.responseReceived' && row.params.requestId === 'marker').params.response.status = 200;
  assert.equal(accountLoadBytes(markerFailure).ok, false);
  const noResponse = fixture().filter(row => !(row.method === 'Network.responseReceived' && row.params.requestId === 'css'));
  assert.equal(accountLoadBytes(noResponse).ok, false);
  assert.equal(accountLoadBytes([]).ok, false);
  assert.equal(accountLoadBytes(null).ok, false);
});

test('all transfer categories, including MIME classification and worker events, reconcile', () => {
  const rows = [];
  const resources = [['/a.mjs', ''], ['/a.glb.part0', ''], ['/a.ktx2', ''], ['/a.opus', ''], ['/a.woff2', ''],
    ['/opaque', 'application/json'], ['/index.html', 'text/html'], ['/a.wasm', 'application/wasm']];
  resources.forEach(([pathname, mimeType], index) => {
    const id = `type${index}`;
    rows.push(request(id, pathname, 1 + index / 10), response(id, 2, { mimeType }), data(id, 3, 10), finished(id, 4, 30));
    rows[rows.length - 2].session = 'asset-worker';
  });
  rows.push(request('marker', '/__nyd_cutoff', 10), response('marker', 10.1, { status: 204 }));
  const result = accountLoadBytes(rows);
  assert.equal(result.ok, true);
  assert.deepEqual(result.byType, Object.fromEntries(BYTE_TYPES.map(type => [type, 10])));
  assert.equal(result.bytes, 80);
});

test('local blob bodies are retained as non-wire inventory; missing HTTP encoded bytes still fail', () => {
  const local = [
    event('requestWillBeSent', { requestId: 'blob', timestamp: 5, request: { url: 'blob:http://127.0.0.1:8177/self-made' } }),
    response('blob', 5.1, { encodedDataLength: -1, mimeType: 'image/png', headers: { 'content-length': '50000' } }),
    event('dataReceived', { requestId: 'blob', timestamp: 5.2, dataLength: 50000, encodedDataLength: 0 }),
    finished('blob', 5.3, -1),
  ];
  const result = accountLoadBytes([...local, ...fixture()]);
  assert.equal(result.ok, true);
  assert.equal(result.bytes, 210);
  const blob = result.inventory.find(row => row.requestId === 'blob');
  assert.equal(blob.wire, false);
  assert.equal(blob.loadingFinishedEncodedDataLength, null);
  assert.match(blob.transferUnavailable.reason, /no loopback wire transfer/);
  const missing = fixture();
  missing.find(row => row.method === 'Network.dataReceived' && row.params.requestId === 'css').params.encodedDataLength = 0;
  assert.equal(accountLoadBytes(missing).ok, false, 'never substitute decoded bytes or completion totals');
});

test('tool import needs neither browser/dependencies nor capture environment and opens no resources', () => {
  const modulePath = fileURLToPath(toolURL);
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', 'await import(process.argv[2]); console.log("import-safe")', 'nx138-import-parent', modulePath], {
    encoding: 'utf8', timeout: 10000, env: { ...process.env, CHROME_PATH: '/missing-nx138-browser', PW_PATH: '/missing-nx138-dependency' },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'import-safe');
});

test('CLI check uses the pure verdict without browser setup and capture refuses an existing baseline', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx138-verdict-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const baseline = path.join(directory, 'baseline.json'), measurement = path.join(directory, 'measurement.json');
  const modulePath = fileURLToPath(toolURL);
  const env = { ...process.env, CHROME_PATH: '/missing-nx138-browser', PW_PATH: '/missing-nx138-dependency' };
  const run = argv => spawnSync(process.execPath, [modulePath, ...argv], { encoding: 'utf8', timeout: 10000, env });
  fs.writeFileSync(baseline, JSON.stringify({ profiles: table(1000), meta }));
  const original = fs.readFileSync(baseline);
  for (const [bytes, expectedExit] of [[1000, 0], [1050, 0], [1051, 1]]) {
    fs.writeFileSync(measurement, JSON.stringify({ profiles: table(bytes), meta }));
    const result = run(['--check', '--measurement', measurement, '--baseline', baseline]);
    assert.equal(result.status, expectedExit, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), checkLoadBytes({ profiles: table(bytes), meta }, { profiles: table(1000), meta }));
    assert.deepEqual(fs.readFileSync(baseline), original);
  }
  const refused = run(['--capture', '--baseline', baseline, '--out', path.join(directory, 'capture')]);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /baseline already exists; refusing to overwrite/);
  assert.deepEqual(fs.readFileSync(baseline), original);
});

test('NX138/CDP-157 green analyzer control detects missing document and worker bootstrap wire accounting', () => {
  const rows = fixture();
  rows.push(request('document', '/index.html', 0.5), response('document', 0.6, { headers: { 'content-length': '25' } }),
    event('dataReceived', { requestId: 'document', timestamp: 0.7, dataLength: 25, encodedDataLength: 0 }), finished('document', 0.8, 45));
  rows.push(request('worker-script', '/js/self_made_worker.js', 2.5), data('worker-script', 3, 40), finished('worker-script', 4, 60));
  const result = accountLoadBytes(rows);
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some(reason => reason.includes('missing encoded body accounting')));
  assert.ok(result.reasons.some(reason => reason.includes('finished request lacks response accounting')));
});

test.todo('NX138/CDP-157 owner: native Chromium must expose complete document/worker encoded events before a cold-byte baseline can be certified');
