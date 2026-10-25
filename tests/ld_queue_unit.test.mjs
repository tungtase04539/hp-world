import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, QUEUE } from '../server/src/game/queue.js';
import { createTicketer } from '../server/src/game/tickets.js';
import { joinRetryAfter } from '../js/net/session.js';

test('FIFO: later poll cannot take an available slot before the head, even with two free', () => {
  let load = 2;
  const q = createQueue({ capacity: 2, load: () => load });
  assert.equal(q.request('A').position, 1);
  assert.equal(q.request('B').position, 2);
  load = 0;
  assert.equal(q.request('B').ok, false);
  assert.equal(q.request('A').ok, true); q.reserve('a', 'A', Date.now() + 60000);
  assert.equal(q.request('B').ok, true); q.reserve('b', 'B', Date.now() + 60000);
  assert.equal(q.stats().reserved + q.stats().load, 2);
});

test('a held reservation renews behind waiters without another slot; old release is harmless', () => {
  const q = createQueue({ capacity: 2, load: () => 0 });
  for (const a of ['A', 'B']) { assert.equal(q.request(a).ok, true); q.reserve(a, a, Date.now() + 60000); }
  assert.equal(q.request('C').position, 1);
  for (let i = 0; i < 100; i++) {
    assert.equal(q.request('A').ok, true);
    q.reserve('a' + i, 'A', Date.now() + 60000);
    q.release('A');
    assert.equal(q.stats().reserved, 2);
    assert.equal(q.stats().queued, 1);
  }
});

test('poll lease ends at exactly 30s; polling does not reorder FIFO; ticket expires at 60s', () => {
  let t = 0, load = 2;
  const q = createQueue({ capacity: 2, load: () => load, now: () => t });
  q.request('A'); q.request('B');
  t = 20000; assert.equal(q.request('B').position, 2);
  t = QUEUE.POLL_TIMEOUT_MS; assert.equal(q.request('B').position, 1);
  load = 0; assert.equal(q.request('B').ok, true); q.reserve('b', 'B', t + 60000);
  t += 59999; assert.equal(q.stats().reserved, 1);
  t++; assert.equal(q.stats().reserved, 0);
  const tickets = createTicketer({ key: Buffer.alloc(32, 1).toString('base64url'), now: () => t });
  const ticket = tickets.issue('00000000-0000-4000-8000-000000000001');
  assert.equal(tickets.ttlS, 60); assert.equal(tickets.verify(ticket.ticket).ok, true);
  t += 60000; assert.equal(tickets.verify(ticket.ticket).ok, false);
});

test('L4 keeps FIFO, but existing live/resumable session reconnects without another reservation', () => {
  const q = createQueue({ capacity: 2, load: () => 2 });
  q.setBlocked(true);
  assert.equal(q.request('A').position, 1);
  assert.equal(q.request('B').position, 2);
  assert.equal(q.request('old', { hasSession: true }).ok, true);
  assert.equal(q.stats().reserved, 0);
  q.setBlocked(false); assert.equal(q.request('B').position, 2);
});

test('HELLO of an older ticket replaces the account reservation in capacity accounting', () => {
  const sessions = new Set();
  const q = createQueue({ capacity: 2, load: () => sessions.size, hasSession: id => sessions.has(id) });
  q.reserve('old', 'A', Date.now() + 60000); q.reserve('new', 'A', Date.now() + 60000);
  q.reserve('other', 'B', Date.now() + 60000);
  sessions.add('A'); q.release('old');
  assert.equal(q.stats().reserved, 1);
  assert.equal(q.stats().load + q.stats().reserved, 2);
  sessions.delete('A'); assert.equal(q.stats().reserved, 1);
});

test('Retry-After accepts dates/seconds, rejects invalid hints, and honours the longer hint', () => {
  const headers = value => ({ get: () => value });
  assert.equal(joinRetryAfter(headers('7'), { retryAfterS: 11 }), 11);
  assert.equal(joinRetryAfter(headers('Thu, 01 Jan 1970 00:00:20 GMT'), {}, 5000), 15);
  assert.equal(joinRetryAfter(headers('garbage'), { retryAfterS: 6 }), 6);
  assert.equal(joinRetryAfter(headers('-1'), { retryAfterS: -2 }), 0);
});
