import test from 'node:test';
import assert from 'node:assert/strict';
import { createFareIntent, createAlightRequest, createTransitUI, transitText } from '../../js/v2/transit_ui.js';

const body = { objectId: 'stop.k4.ben_binh', routeId: '01', busIndex: 0 };
const occurrence = { id: '01:0:arrival-1', departureMs: 20000 };
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
function fixture(buy) {
  let now = 0, keys = 0;
  const calls = [], controller = createFareIntent({ nowMs: () => now,
    newReqId: () => 'g15d_request_' + ++keys, buy: (kind, request) => { calls.push([kind, request]); return buy(kind, request); } });
  return { controller, calls, at: time => { now = time; } };
}

test('G15d fare scaffold retains one pending occurrence and stable reqId during retry, never turns an ACK into a boarding pass', async () => {
  const d = deferred(), f = fixture(() => d.promise);
  const p = f.controller.begin('bus', body, occurrence);
  assert.equal(f.controller.begin('bus', body, occurrence), p);
  await Promise.resolve(); assert.equal(f.calls.length, 1);
  d.reject(Error('connection lost'));
  assert.equal((await p).code, 'connection_lost');
  const original = f.calls[0][1].reqId;
  const retry = f.controller.retry(); await Promise.resolve();
  assert.equal((await retry).code, 'connection_lost');
  assert.equal(f.calls.length, 2); assert.equal(f.calls[1][1].reqId, original);
  assert.equal(f.controller.snapshot().occurrence, occurrence.id);
  assert.equal(f.controller.snapshot().status, 'uncertain');
  f.controller.dispose();
});

test('G15d replay acknowledges only the original purchase; it cannot buy another service or later departure with the same key', async () => {
  const f = fixture(async () => ({ ok: true, replay: true, balance: 30000 }));
  const r = await f.controller.begin('bus', body, occurrence);
  assert.equal(r.code, 'replay_acknowledged'); assert.equal(r.allowBoarding, false);
  assert.equal((await f.controller.begin('ferry', { objectId: 'ferry.ben_binh.south', pier: 'south' }, occurrence)).code, 'intent_conflict');
  assert.equal((await f.controller.begin('bus', body, { ...occurrence, id: '01:0:arrival-2' })).code, 'intent_conflict');
  assert.equal(f.calls.length, 1);
  assert.equal((await f.controller.begin('bus', { ...body, reqId: f.calls[0][1].reqId }, occurrence)).code, 'invalid_intent');
  f.controller.dispose();
});

test('G15d late success after missed dwell preserves the paid occurrence and never mounts the next bus', async () => {
  const d = deferred(), f = fixture(() => d.promise);
  const p = f.controller.begin('bus', body, occurrence); await Promise.resolve();
  f.at(20001); d.resolve({ ok: true, replay: false, balance: 23000 });
  const r = await p; assert.equal(r.code, 'missed_departure'); assert.equal(r.allowBoarding, false);
  assert.equal(f.controller.snapshot().occurrence, occurrence.id);
  assert.equal((await f.controller.retry()).code, 'nothing_to_retry'); assert.equal(f.calls.length, 1);
  f.controller.dispose();
});

test('G15d cancellation, disconnect and disposal ignore late success and cannot retry into a new ride', async () => {
  for (const method of ['cancel', 'disconnect', 'dispose']) {
    const d = deferred(), f = fixture(() => d.promise);
    const p = f.controller.begin('bus', body, occurrence); await Promise.resolve();
    f.controller[method](); d.resolve({ ok: true, replay: false });
    assert.equal((await p).code, 'stale_response');
    assert.equal(f.controller.snapshot().status, 'cancelled');
    assert.equal((await f.controller.retry()).code, 'nothing_to_retry'); assert.equal(f.calls.length, 1);
    f.controller.dispose();
  }
});

test('G15d refuses insufficient funds, keeps the original intent on a rejected response and renders bilingual transit-only copy', async () => {
  const f = fixture(async () => ({ ok: false, code: 'insufficient_funds' }));
  assert.equal((await f.controller.begin('bus', body, occurrence)).code, 'insufficient_funds');
  assert.equal((await f.controller.begin('bus', body, occurrence)).allowBoarding, false); assert.equal(f.calls.length, 1);
  assert.equal(transitText({}, 'vi', 'stopCard', 'insufficient', { price: '7.000' }), 'Chưa đủ 7.000 đ');
  assert.equal(transitText({}, 'en', 'stopCard', 'insufficient', { price: '7,000' }), 'Need 7,000 đ');
  assert.equal(transitText({ world_copy: { ui: { layers: { bus: { vi: 'Xe tuyến', en: 'Route buses' } } } } }, 'en', 'layers', 'bus'), 'Route buses');
  const ui = createTransitUI({ tables: {}, doc: null });
  ui.render({ kind: 'bus', code: 'insufficient_funds', price: 7000 });
  assert.equal(ui.model().code, 'insufficient_funds'); ui.dispose(); ui.dispose();
  assert.equal(ui.model(), null); f.controller.dispose();
});

test('G15d next-stop request toggle/cancel retains the named source stop; this is UI state, not an alight or teleport adapter', () => {
  const r = createAlightRequest();
  assert.equal(r.toggle('stop.k3.cho_sat'), 'stop.k3.cho_sat');
  assert.equal(r.atStop('stop.k4.ben_binh'), false);
  assert.equal(r.atStop('stop.k3.cho_sat'), true);
  assert.equal(r.toggle('stop.k3.cho_sat'), null);
  r.toggle('ferry.ben_binh.north'); r.cancel(); assert.equal(r.target(), null);
});
