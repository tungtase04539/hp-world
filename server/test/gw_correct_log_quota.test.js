// GW-CORRECT-LOG-QUOTA-SHARED: at LOG_LEVEL=debug the gateway writes one debug 'violation' line per rejected STATE
// (game/gateway.js, owner runbook: "who got pulled back and why"). Those lines used to share s.corrLogN with the real
// 'correct' lines, so 40 debug rejections silently used up the session's CORRECT quota and every later CORRECT line of
// that session was dropped. This drives the real server over a real socket with a capturing logger:
//   50 rejected STATEs that do not CORRECT -> a hard TELEPORT -> the 'correct' info line must still be logged,
//   each kind keeps its own per-session cap of 40, and INFO level behaviour is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { createLogger } from '../src/log.js';
import { connectPlayer, clk, sleep } from './core_util.mjs';
import { S2C, CORRECT_REASON } from '../../js/shared/protocol.js';

function bootLogged(level) {
  const lines = [];
  const stream = { write: (s) => { try { lines.push(JSON.parse(s)); } catch { /* a partial line cannot happen: write() is one record */ } return true; } };
  return bootTestServer({ INVITE_REQUIRED: 'false' }, { log: createLogger({ level, stream, bindings: { svc: 'test' } }) })
    .then((s) => ({ s, lines }));
}

// guest -> join -> WS -> HELLO -> WELCOME/WORLD -> READY -> the session receives snapshots
async function connect(s) {
  const A = await connectPlayer(s, 'Nhat');
  await A.c.wait((m) => m.op === S2C.SNAPSHOT);
  return { A, sess: s.app.get('sessions').get(A.account.id) };
}

const net = (lines, msg) => lines.filter((l) => l.msg === msg && l.mod === 'gateway');

// One accepted STATE anchors the validator, then `count` STATEs whose client clock jumps ~3 s ahead: each is a TIME
// violation and moves nowhere, so the distance windows stay quiet. The points system (not the subject here) is parked
// below zero so the rejects never cross the CORRECT threshold — the gateway must log them as plain rejections.
async function rejectMany(A, sess, count) {
  const e = sess.entity;
  const x = e.x + 0.1, z = e.z, y = e.y;
  let cms = clk();
  A.c.state({ clientMs: cms, x, z, y });
  await sleep(60);
  sess.v.points = -1e6;
  for (let i = 0; i < count; i++) {
    cms = (cms + 3000) & 0xffff;
    A.c.state({ clientMs: cms, x, z, y, corrEpoch: sess.corrEpoch });
    await sleep(30);   // stay inside the STATE token bucket (25/s, burst 25)
  }
  return { cms, x, z, y };
}

test('GW-CORRECT-LOG-QUOTA-SHARED: 50 debug rejection lines do not silence the session CORRECT line', async () => {
  const { s, lines } = await bootLogged('debug');
  try {
    const { A, sess } = await connect(s);
    const ctx = await rejectMany(A, sess, 50);

    const viol = net(lines, 'violation');
    assert.equal(viol.length, 40, 'the debug rejection lines keep their own cap of 40');
    assert.deepEqual(viol.slice(0, 3).map((l) => l.reason), ['time', 'time', 'time']);
    assert.deepEqual(viol.map((l) => l.n), Array.from({ length: 40 }, (_, i) => i + 1), 'the violation counter is its own');

    // hard TELEPORT: 80 m in one step — the first real CORRECT of this session
    A.c.state({ clientMs: (ctx.cms + 16) & 0xffff, x: ctx.x + 80, z: ctx.z, y: ctx.y, corrEpoch: sess.corrEpoch });
    const cor = await A.c.wait((m) => m.op === S2C.CORRECT);
    assert.equal(cor.reason, CORRECT_REASON.TELEPORT);

    const info = net(lines, 'correct');
    assert.equal(info.length, 1, 'the first real CORRECT is still logged after 50 debug rejections');
    assert.equal(info[0].reason, 'teleport');
    assert.equal(info[0].n, 1, 'CORRECT has its own counter (was 51 before the fix)');

    // the CORRECT quota still bounds CORRECT lines: drive 45 more hard corrections (epoch acknowledged every time)
    let epoch = cor.epoch, cms = (ctx.cms + 66) & 0xffff;
    for (let i = 0; i < 45; i++) {
      await sleep(40);   // token bucket
      cms = (cms + 50) & 0xffff;
      A.c.state({ clientMs: cms, x: ctx.x + 80, z: ctx.z, y: ctx.y, corrEpoch: epoch });
      const c = await A.c.wait((m) => m.op === S2C.CORRECT);
      epoch = c.epoch;
    }
    const infoAll = net(lines, 'correct');
    assert.equal(infoAll.length, 40, 'the CORRECT quota still caps its own lines at 40');
    assert.equal(infoAll[39].n, 40);
    assert.equal(net(lines, 'violation').length, 40, 'later CORRECTs add no violation lines');
  } finally { await s.app.stop(); }
});

test('GW-CORRECT-LOG-QUOTA-SHARED: INFO level behaviour is unchanged (rejections are not logged at all)', async () => {
  const { s, lines } = await bootLogged('info');
  try {
    const { A, sess } = await connect(s);
    const ctx = await rejectMany(A, sess, 50);
    assert.equal(net(lines, 'violation').length, 0, 'no debug rejection lines at info');

    A.c.state({ clientMs: (ctx.cms + 16) & 0xffff, x: ctx.x + 80, z: ctx.z, y: ctx.y, corrEpoch: sess.corrEpoch });
    const cor = await A.c.wait((m) => m.op === S2C.CORRECT);
    assert.equal(cor.reason, CORRECT_REASON.TELEPORT);
    const info = net(lines, 'correct');
    assert.equal(info.length, 1);
    assert.equal(info[0].reason, 'teleport');
    assert.equal(info[0].n, 1);
  } finally { await s.app.stop(); }
});
