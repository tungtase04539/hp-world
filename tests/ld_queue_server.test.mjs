import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, joinTicket, connectPlayer, Client } from '../server/test/core_util.mjs';
import { S2C, KICK_REASON } from '../js/shared/protocol.js';
import { createQuest3Store } from '../server/src/game/quest3_store.js';

test('disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress', async () => {
  const s = await bootCore({ CAPACITY: '2' });
  try {
    const accounts = [];
    for (const name of ['QueueA', 'QueueB', 'QueueC', 'QueueD', 'QueueE']) accounts.push(await guest(s, name));
    const burst = await Promise.all(accounts.map(g => joinTicket(s, g.accessToken)));
    assert.equal(burst.filter(r => r.body.ticket).length, 2);
    assert.equal(burst.filter(r => r.body.queue).length, 3);
    assert.equal(s.app.get('queue').stats().reserved, 2);
    const admitted = accounts.filter((a, i) => burst[i].body.ticket);
    const a = admitted[0];
    // Older tickets stay valid: HELLO using one must clear a newer held slot too.
    assert.ok((await joinTicket(s, a.accessToken)).body.ticket);
    const oldTicket = burst[accounts.indexOf(a)].body.ticket;
    const first = await Client.open(s.ws + '/play'); first.hello(oldTicket);
    const welcome = await first.op(S2C.WELCOME); await first.op(S2C.WORLD); first.ready();
    const player = { c: first, welcome };
    assert.equal(s.app.get('queue').stats().reserved, 1, 'only the other account remains reserved');
    assert.ok(s.app.get('queue').stats().load + s.app.get('queue').stats().reserved <= 2);
    const store = createQuest3Store(s.app.db);
    const before = await store.getState(a.account.id);
    const id = player.welcome.netId;
    // The client close event can precede the gateway's transition to limbo.
    const connection = s.app.get('sessions').byNetId(id).conn;
    let offDisconnect, disconnectTimer;
    const disconnected = new Promise((resolve, reject) => {
      offDisconnect = s.app.bus.on('conn:close', ({ conn }) => {
        if (conn !== connection) return;
        clearTimeout(disconnectTimer);
        resolve();
      });
      disconnectTimer = setTimeout(() => reject(new Error('server disconnect deadline')), 3000);
    });
    try { await Promise.all([player.c.terminate(), disconnected]); }
    finally { offDisconnect(); clearTimeout(disconnectTimer); }
    assert.equal(s.app.get('sessions').load(), 1);
    const reconnect = await connectPlayer(s, 'QueueA', { auth: a });
    assert.equal(reconnect.welcome.netId, id);
    const otherTab = await connectPlayer(s, 'QueueA', { auth: a });
    await reconnect.c.closedP;
    assert.equal(s.app.get('sessions').load(), 1);
    const after = await store.getState(a.account.id);
    for (const key of ['wallet', 'progress', 'jobs', 'entitlements', 'onboarding']) assert.deepEqual(after[key], before[key], key);
    s.app.get('sim').forceDegrade(4);
    assert.ok((await joinTicket(s, accounts[4].accessToken)).body.queue);
    assert.ok((await joinTicket(s, a.accessToken)).body.ticket, 'L4 reconnect retains old session');
    s.app.get('sim').forceDegrade(-1);
    s.app.get('sessions').kick(a.account.id, KICK_REASON.ADMIN);
    // The unused reservation occupies one slot. FIFO survives reverse polling.
    // Concurrent HTTP requests need not arrive in input-array order. Preserve the
    // FIFO positions actually assigned during the burst before polling backwards.
    const waiting = accounts.map((account,i)=>({account,position:burst[i].body.queue?.position}))
      .filter(row=>row.position).sort((a,b)=>a.position-b.position).map(row=>row.account);
    assert.equal((await joinTicket(s, waiting[1].accessToken)).body.queue.position, 2);
    const head = await joinTicket(s, waiting[0].accessToken);
    assert.ok(head.body.ticket);
    const c = await Client.open(s.ws + '/play'); c.hello(head.body.ticket);
    await c.op(S2C.WELCOME);
    assert.ok(s.app.get('queue').stats().load + s.app.get('queue').stats().reserved <= 2);
    await otherTab.c.close(); await c.close();
  } finally { await s.app.stop(); }
});
