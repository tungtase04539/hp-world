// workers.test.js — D2-5 multi-threaded send. Boots the REAL server with NET_WORKERS=2 (uWS child Apps in worker
// threads, SharedArrayBuffer rings) and checks that feature code cannot tell the difference: /healthz reports the
// workers, players see/hear each other over separate threads, an honest walk is never corrected, takeover/RESUME keep
// their codes, HTTP (JSON body + 413) is proxied to the main thread, upgrade guards still decide globally (Origin 403,
// unknown path 404), a dead worker closes ITS sockets 1011 while the other keeps playing and a replacement is added,
// and TRANSPORT=ws degrades to 0 workers with one warning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, joinTicket, connectPlayer, Client, clk, sleep } from './core_util.mjs';
import { getJson, openWs } from './helpers/client.mjs';
import { loadUws } from '../src/net/transport.js';
import { S2C, SYS, CLOSE, SNAP_FLAG, CHANNEL } from '../../js/shared/protocol.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { RING, C, ringViews, ringWrite, ringRead } from '../src/net/workers.js';

const OPERA = SPAWNS[0];
const snapWith = (pred) => (m) => m.op === S2C.SNAPSHOT && pred(m);
const HAS_UWS = !!loadUws();
const W = HAS_UWS ? {} : { skip: 'uWebSockets.js is not available on this machine' };

test('the SPSC ring keeps records in order, copies payloads and wraps with a SKIP marker', () => {
  const sab = new SharedArrayBuffer(RING.CTRL_BYTES + 128);   // deliberately tiny: forces wrap-arounds
  const ctrl = new Int32Array(sab, 0, 16);
  const ring = ringViews(sab, RING.CTRL_BYTES, 128);
  const expect = [];
  let n = 0;
  for (let round = 0; round < 40; round++) {
    for (;;) {                                          // fill what fits
      const len = 1 + ((round * 7 + n) % 23);
      const payload = new Uint8Array(len).fill((n * 13) & 0xff);
      const connId = 1000 + n, kind = (n % 5) + 1;
      if (!ringWrite(ring, ctrl, C.IN_HEAD, C.IN_TAIL, connId, kind, payload)) break;
      expect.push({ connId, kind, payload });
      n++;
    }
    for (;;) {                                          // drain it all
      const rec = ringRead(ring, ctrl, C.IN_HEAD, C.IN_TAIL);
      if (!rec) break;
      const e = expect.shift();
      assert.deepEqual({ connId: rec.connId, kind: rec.kind, len: rec.len }, { connId: e.connId, kind: e.kind, len: e.payload.length });
      assert.deepEqual([...rec.view], [...e.payload]);
      rec.view.fill(0);                                 // a COPY: corrupting it may not disturb the ring
    }
    assert.equal(expect.length, 0);
    assert.equal(ringRead(ring, ctrl, C.IN_HEAD, C.IN_TAIL), null, 'ring should be empty after a full drain');
  }
  assert.ok(n > 150, 'not enough records exercised: ' + n);
});


async function placed(s, nick, x, z) {
  const g = await guest(s, nick);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}

test('/healthz reports the real worker count; NET_WORKERS=2 with TRANSPORT=ws stays single-thread', W, async () => {
  const s = await bootCore({ NET_WORKERS: '2' });
  try {
    const h = await getJson(s.game + '/healthz');
    assert.equal(h.status, 200, JSON.stringify(h.body));
    assert.equal(h.body.transport, 'uws');
    assert.equal(h.body.workers, 2);
    assert.equal(h.body.ok, true);
  } finally { await s.app.stop(); }

  const w = await bootCore({ NET_WORKERS: '2', TRANSPORT: 'ws' });
  try {
    const h = await getJson(w.game + '/healthz');
    assert.equal(h.body.transport, 'ws');
    assert.equal(h.body.workers, 0);
    // the default stays the single-thread path
    assert.equal((await getJson(w.game + '/healthz')).body.workers, 0);
  } finally { await w.app.stop(); }

  const d = await bootCore();
  try { assert.equal((await getJson(d.game + '/healthz')).body.workers, 0); } finally { await d.app.stop(); }
});

test('players on worker threads see each other, hear each other and an honest walk is never corrected', W, async () => {
  const s = await bootCore({ NET_WORKERS: '2' });
  try {
    const A = await connectPlayer(s, 'Anh', { auth: await placed(s, 'Anh', OPERA.x, OPERA.z) });
    const k = await A.c.op(S2C.SNAPSHOT);
    assert.ok(k.flags & SNAP_FLAG.KEYFRAME);
    const B = await connectPlayer(s, 'Binh', { auth: await placed(s, 'Binh', OPERA.x + 5, OPERA.z) });
    const enter = await A.c.wait(snapWith((m) => m.enters.some((e) => e.netId === B.welcome.netId)));
    const slot = enter.enters.find((e) => e.netId === B.welcome.netId).slot;
    const names = await A.c.op(S2C.NAMES);
    assert.deepEqual(names.names.map((n) => n.name), [B.account.displayName]);
    // B walks east at 3 m/s: A receives UPDATEs for B's slot and B is never pulled back
    const t0 = clk();
    for (let i = 1; i <= 10; i++) { B.c.state({ clientMs: t0 + i * 66, x: OPERA.x + 5 + i * 0.2, z: OPERA.z }); await sleep(66); }
    const upd = await A.c.wait(snapWith((m) => m.updates.some((u) => u.slot === slot && u.x > OPERA.x + 6)));
    assert.ok(upd);
    assert.equal(B.c.all.filter((m) => m.op === S2C.CORRECT).length, 0, 'honest STATE was corrected');
    // SAY within 40 m crosses the worker boundary (both directions go through the main thread)
    s.app.get('sessions').get(A.account.id).playSeconds = 3600;
    B.c.chat('Chao ca nha');
    const say = await A.c.wait((m) => m.op === S2C.CHAT && m.channel === CHANNEL.SAY);
    assert.equal(say.text, 'Chao ca nha');
    assert.equal(say.from, B.welcome.netId);
    assert.equal(s.app.get('sessions').count(), 2);
  } finally { await s.app.stop(); }
});

test('takeover still closes the old socket with 4002; RESUME keeps the netId across workers', W, async () => {
  const s = await bootCore({ NET_WORKERS: '2' });
  try {
    const gA = await placed(s, 'Dung', OPERA.x, OPERA.z);
    const A = await connectPlayer(s, 'Dung', { auth: gA });
    const B = await connectPlayer(s, 'Binh', { auth: await placed(s, 'Binh', OPERA.x + 3, OPERA.z) });
    await B.c.wait(snapWith((m) => m.enters.some((e) => e.netId === A.welcome.netId)));
    const A2 = await connectPlayer(s, 'Dung', { auth: gA, ready: false });
    const dup = await A.c.op(S2C.SYSTEM);
    assert.equal(dup.code, SYS.DUPLICATE_SESSION);
    assert.equal((await A.c.closedP).code, CLOSE.DUPLICATE);
    assert.equal(A2.welcome.netId, A.welcome.netId);
    A2.c.ready();
    await A2.c.wait(snapWith((m) => (m.flags & SNAP_FLAG.KEYFRAME) !== 0));
    // drop the socket completely → limbo → RESUME with the token on a new connection
    const token = A2.welcome.resumeToken;
    await A2.c.terminate();
    await sleep(150);
    const R = await Client.open(s.ws + '/play');
    R.hello('', token);
    const w = await R.op(S2C.WELCOME);
    assert.equal(w.netId, A.welcome.netId);
    const res = await R.op(S2C.SYSTEM);
    assert.equal(res.code, SYS.RESUMED); assert.equal(res.arg, A.welcome.netId);
    await R.wait(snapWith((m) => (m.flags & SNAP_FLAG.KEYFRAME) !== 0));
    R.close();
  } finally { await s.app.stop(); }
});

test('HTTP is proxied to the main thread: JSON body routes work, a body over the limit is 413', W, async () => {
  const s = await bootCore({ NET_WORKERS: '2' });
  try {
    const g = await guest(s, 'Gio');                 // POST /v1/auth/guest with a JSON body
    assert.ok(g.accessToken);
    const j = await joinTicket(s, g.accessToken);    // POST /v1/join with a JSON body
    assert.equal(j.status, 200, JSON.stringify(j.body));
    assert.ok(j.body.ticket);
    const big = await fetch(s.game + '/v1/auth/guest', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pad: 'x'.repeat(40 * 1024) }),
    });
    assert.equal(big.status, 413);
    // a GET also goes through the proxy and keeps the JSON shape
    const h = await getJson(s.game + '/healthz');
    assert.equal(h.status, 200); assert.equal(h.body.proto, 1);
  } finally { await s.app.stop(); }
});

test('upgrade guards still run globally: foreign Origin → 403, unknown WS path → 404', W, async () => {
  const s = await bootCore({ NET_WORKERS: '2' });
  try {
    await assert.rejects(openWs(s.ws + '/play', { origin: 'https://evil.example' }), (e) => e.status === 403);
    await assert.rejects(openWs(s.ws + '/no-such-route'), (e) => e.status === 404);
    // a normal connection (no Origin header) is allowed and speaks the protocol
    const c = await Client.open(s.ws + '/play');
    c.ping(7);
    assert.equal((await c.op(S2C.PONG)).clientTime, 7);
    c.close();
    // a SECOND route (/probe) goes through the same proxy, and its per-IP guard still counts globally (8 max)
    const probes = [];
    for (let i = 0; i < 8; i++) probes.push(await Client.open(s.ws + '/probe'));
    probes[0].ping(3);
    assert.equal((await probes[0].op(S2C.PONG)).clientTime, 3);
    await assert.rejects(openWs(s.ws + '/probe'), (e) => e.status === 429);
    for (const p of probes) await p.close();
    for (let k = 0; k < 100 && s.app.get('netprobe').stats().open > 0; k++) await sleep(5);
    // sequential churn: each close must reach the main thread (the /probe guard counts OPEN sockets — a lost CLOSE
    // would make the 9th connect fail with 429 and would also leak a worker accounting slot)
    for (let i = 0; i < 20; i++) {
      const c = await Client.open(s.ws + '/probe');
      c.ping(i);
      assert.equal((await c.op(S2C.PONG)).clientTime, i);
      await c.close();
      for (let k = 0; k < 100 && s.app.get('netprobe').stats().open > 0; k++) await sleep(5);   // CLOSE reached main
      assert.equal(s.app.get('netprobe').stats().open, 0, 'a /probe CLOSE never reached the main thread');
    }
  } finally { await s.app.stop(); }
});

test('a dead worker closes its own sockets 1011, the other keeps playing, a replacement is added', W, async () => {
  const s = await bootCore({ NET_WORKERS: '2' });
  try {
    const closes = [];
    const alerts = [];
    s.app.bus.on('conn:close', ({ conn, code }) => closes.push({ id: conn.id, code }));
    s.app.bus.on('alert', (a) => alerts.push(a));
    const players = [];
    for (let i = 0; i < 6; i++) {
      const p = await connectPlayer(s, 'Phat' + i, { auth: await placed(s, 'Phat' + i, OPERA.x + i, OPERA.z) });
      await p.c.op(S2C.SNAPSHOT);
      players.push(p);
    }
    assert.equal(s.app.ws.workers, 2);
    assert.ok(s.app.ws._crashWorker(0), 'crash hook returned false');
    // wait for the death to reach the main thread (its sockets closed 1011)…
    for (let i = 0; i < 200 && !closes.some((c) => c.code === 1011); i++) await sleep(50);
    assert.ok(closes.some((c) => c.code === 1011), 'no connection was closed with 1011: ' + JSON.stringify(closes));
    // …then for the replacement worker to be ready
    for (let i = 0; i < 200 && s.app.ws.workers < 2; i++) await sleep(50);
    assert.equal(s.app.ws.workers, 2, 'worker was not replaced');
    assert.ok(alerts.some((a) => a.kind === 'worker_down'), 'no worker_down alert: ' + JSON.stringify(alerts));
    // at least one player survived on the other worker and still speaks the protocol
    let alive = 0;
    for (const p of players) {
      if (p.c.closed) continue;
      try { p.c.ping(11); const pong = await p.c.wait((m) => m.op === S2C.PONG && m.clientTime === 11, 1500); if (pong) alive++; } catch { /* closed */ }
    }
    assert.ok(alive >= 1, 'every player lost its socket (the crash killed the wrong scope)');
    // a NEW connection works after the respawn
    const N = await connectPlayer(s, 'Moi', { auth: await placed(s, 'Moi', OPERA.x + 9, OPERA.z) });
    await N.c.op(S2C.SNAPSHOT);
    N.c.ping(12);
    assert.equal((await N.c.op(S2C.PONG)).clientTime, 12);
    assert.equal((await getJson(s.game + '/healthz')).body.workers, 2);
  } finally { await s.app.stop(); }
});
