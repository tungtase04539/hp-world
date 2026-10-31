// Regression (review of 0549bae1, 29/10): a new tab whose socket dies while the final locked account read is in flight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, joinTicket, connectPlayer, Client, sleep } from './core_util.mjs';
import { S2C, SYS } from '../../js/shared/protocol.js';

test('HELLO takeover whose socket closes during the final locked read', async (t) => {
  const server = await bootCore({ HP_VOICE_ENABLED: 'false' });
  t.after(() => server.app.stop());
  const p1 = await connectPlayer(server, 'TabCu');
  await sleep(300);
  const sessions = server.app.get('sessions');
  const id = p1.account.id;
  const s = sessions.get(id);
  assert.equal(s.state, 'active');
  const ticket = await joinTicket(server, p1.tokens.accessToken);
  const db = server.app.db, originalOne = db.one;
  let release, parked;
  const waiting = new Promise((r) => { parked = r; });
  const gate = new Promise((r) => { release = r; });
  db.one = async (sql, args) => {
    if (sql.includes('FOR UPDATE') && sql.includes('permanent_ban')) { parked(); await gate; }
    return originalOne(sql, args);
  };
  t.after(() => { release(); db.one = originalOne; });
  const c2 = await Client.open(server.ws + '/play');
  c2.hello(ticket.body.ticket);
  await Promise.race([waiting, sleep(5000).then(() => { throw new Error('final read was not reached'); })]);
  await c2.terminate();             // the new tab disappears while HELLO is parked
  await sleep(200);
  release();
  await sleep(500);
  const dup = p1.c.all.find((m) => m.op === S2C.SYSTEM && m.code === SYS.DUPLICATE_SESSION);
  const s2 = sessions.get(id);
  console.log('old tab got DUPLICATE_SESSION:', !!dup, '| old tab closed:', !!p1.c.closed,
    '| session state:', s2 && s2.state, '| session.conn closed:', !!(s2 && s2.conn && s2.conn.closed),
    '| in active list:', !!(s2 && sessions.active.includes(s2)));
  assert.ok(!dup, 'a dead new tab must not kick the live old tab (DUPLICATE_SESSION)');
});

test('fresh HELLO whose socket closes during the final locked read', async (t) => {
  const server = await bootCore({ HP_VOICE_ENABLED: 'false' });
  t.after(() => server.app.stop());
  const { guest } = await import('./core_util.mjs');
  const g = await guest(server, 'TabMoi');
  const ticket = await joinTicket(server, g.accessToken);
  const sessions = server.app.get('sessions');
  const db = server.app.db, originalOne = db.one;
  let release, parked;
  const waiting = new Promise((r) => { parked = r; });
  const gate = new Promise((r) => { release = r; });
  db.one = async (sql, args) => {
    if (sql.includes('FOR UPDATE') && sql.includes('permanent_ban')) { parked(); await gate; }
    return originalOne(sql, args);
  };
  t.after(() => { release(); db.one = originalOne; });
  const c2 = await Client.open(server.ws + '/play');
  c2.hello(ticket.body.ticket);
  await Promise.race([waiting, sleep(5000).then(() => { throw new Error('final read was not reached'); })]);
  await c2.terminate();
  await sleep(200);
  release();
  await sleep(300);
  const s = sessions.get(g.account.id);
  console.log('ghost session created after socket closed:', !!s, s && s.state, '| load():', sessions.load());
  assert.equal(s, null, 'no session for a socket that closed before attach');
});
