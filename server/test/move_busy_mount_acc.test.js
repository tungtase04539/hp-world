// ACCEPTANCE (G4, written blind before the fix) — MOVE-BUSY-MOUNT-MODE-POINT:
// an honest E-spam on a shared cyclo held by someone else must not earn violation points / a CORRECT, while a client
// that spoofs the busy vehicle (or farms the BUSY reply for slack) still gets nothing accepted and is corrected.
// Real server + real sockets + real Validator/vehicles, fake server clock (app.nowMs), 45 ms real pacing per message
// (STATE rate bucket 25/s).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, joinTicket, Client, sleep } from './core_util.mjs';
import { S2C, EVENT, ACTION, ACTION_RESULT } from '../../js/shared/protocol.js';
import { MODE } from '../../js/shared/constants.js';
import { SPAWNS } from '../../js/shared/spawns.js';

const O = SPAWNS[0];
const LAT = 30;          // one-way latency: client stamp = server time − LAT
const REF = 5;

async function player(s, nick, x, z) {
  const g = await guest(s, nick);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  const j = await joinTicket(s, g.accessToken);
  const c = await Client.open(s.ws + '/play');
  c.hello(j.body.ticket);
  await c.op(S2C.WELCOME); await c.op(S2C.WORLD);
  c.ready();
  await sleep(30);
  return { c, account: g.account, sess: s.app.get('sessions').get(g.account.id), ep: 0, corr: 0, req: 10 };
}
// fake clock + message helpers
function rig(s) {
  const k = { T: Math.ceil(s.app.nowMs()) + 200 };
  s.app.nowMs = () => k.T;
  // a real client applies every CORRECT (new epoch) before its next STATE
  const sync = (P) => { for (const m of P.c.drain(S2C.CORRECT)) { P.corr++; P.ep = m.epoch; P.snap = { x: m.x, z: m.z }; } };
  k.st = async (P, o) => {
    sync(P);
    P.c.state({ clientMs: (k.T - LAT) & 0xffff, corrEpoch: P.ep, ...o });
    await sleep(45);
    sync(P);
  };
  k.act = (P, type, target) => { const id = ++P.req; P.c.action(id, type, target); return id; };
  k.result = async (P, id) => (await P.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === id, 2000)).args[1];
  return k;
}
const near = (e, x, z, tol = 0.15) => Math.hypot(e.x - x, e.z - z) <= tol;

test('honest E-spam on a busy shared cyclo: 10 attempts in 10 s → 0 CORRECT, 0 kick, no points, walking accepted', async () => {
  const s = await bootCore();
  try {
    const B = await player(s, 'Chu', O.x + 4.5, O.z - 1);
    const A = await player(s, 'Khach', O.x, O.z);
    B.c.action(1, ACTION.MOUNT, REF);
    // D0-5: READY now also sends EVENT CHAT_MODE — target the ACTION_RESULT itself
    assert.deepEqual((await B.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT)).args, [1, ACTION_RESULT.OK]);
    const k = rig(s);
    const V = { x: O.x + 4.5, z: O.z };          // the parked cyclo (B holds the claim)
    const D = { x: V.x, z: V.z + 0.8 };          // free spot beside it where the client force-dismounts
    let maxPts = 0;
    let px = O.x, pz = O.z;
    // an honest client snaps to every CORRECT it gets
    const st = async (o) => {
      await k.st(A, o); maxPts = Math.max(maxPts, A.sess.v.points);
      if (A.snap) { px = A.snap.x; pz = A.snap.z; A.snap = null; }
    };
    // standing at P0 for 0.6 s
    for (let t = 0; t <= 600; t += 66) { k.T += 66; await st({ x: O.x, z: O.z }); }
    const accAfterDismount = [];
    for (let a = 0; a < 10 && !A.c.closed; a++) {
      const tk = k.T + 66;
      // E: optimistic mount → ACTION MOUNT + immediate STATE (CYCLO at the seat) + one cadence STATE before the reply
      k.T = tk;
      const id = k.act(A, ACTION.MOUNT, REF);
      await st({ x: V.x, z: V.z, state: MODE.CYCLO, vehicleRef: REF });
      k.T = tk + 66;
      await st({ x: V.x, z: V.z, state: MODE.CYCLO, vehicleRef: REF });
      if (A.c.closed) break;
      assert.equal(await k.result(A, id), ACTION_RESULT.BUSY, 'B holds the cyclo');
      // BUSY reply (≈ 1 RTT): force-dismount beside the vehicle → ACTION DISMOUNT + immediate WALK STATE
      k.T = tk + 150;
      k.act(A, ACTION.DISMOUNT, REF);
      px = D.x; pz = D.z;
      await st({ x: D.x, z: D.z });
      accAfterDismount.push(near(A.sess.entity, D.x, D.z));
      // then walk back towards P0 at 2.7 m/s until the next attempt
      for (let t = tk + 216; t < tk + 1000; t += 66) {
        k.T = t;
        const dx = O.x - px, dz = O.z - pz, L = Math.hypot(dx, dz);
        const step = Math.min(L, 2.7 * 0.066);
        if (L > 1e-6) { px += (dx / L) * step; pz += (dz / L) * step; }
        await st({ x: px, z: pz });
      }
    }
    // one more second of normal walking
    for (let i = 0; i < 15; i++) { k.T += 66; px += 2.7 * 0.066; await st({ x: px, z: pz }); }
    await sleep(100);
    assert.equal(A.c.closed, null, 'honest player not kicked');
    assert.equal(A.corr + A.c.drain(S2C.CORRECT).length, 0, 'honest player never CORRECTed');
    assert.ok(maxPts <= 1, `honest E-spam earned violation points: max ${maxPts}`);
    assert.deepEqual(accAfterDismount, Array(10).fill(true), 'the WALK STATE beside the vehicle after BUSY is accepted');
    assert.ok(near(A.sess.entity, px, pz), 'normal walking after the spam is accepted');
    assert.equal(A.sess.entity.mode, MODE.WALK);
    assert.equal(s.app.get('validate').vehicles.holder(REF), B.sess, 'B keeps the claim');
  } finally { await s.app.stop(); }
});

test('cheat guards: spoofing a busy cyclo (with or without ACTION MOUNT) and farming BUSY for slack gain nothing', async () => {
  const s = await bootCore();
  try {
    const B = await player(s, 'Chu2', O.x + 4.5, O.z - 1);
    const C = await player(s, 'Gian1', O.x, O.z + 10);
    const E = await player(s, 'Gian2', O.x, O.z + 20);
    const F = await player(s, 'Gian3', O.x, O.z + 30);
    B.c.action(1, ACTION.MOUNT, REF);
    // D0-5: READY now also sends EVENT CHAT_MODE — target the ACTION_RESULT itself
    assert.deepEqual((await B.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT)).args, [1, ACTION_RESULT.OK]);
    const k = rig(s);

    // C (one ACTION MOUNT → BUSY) and E (no ACTION) keep sending CYCLO ref 5 for 5 s while moving 10 m/s
    for (const [P, withAction] of [[C, true], [E, false]]) {
      const x0 = P.sess.entity.x, z0 = P.sess.entity.z;
      for (let i = 0; i < 5; i++) { k.T += 66; await k.st(P, { x: x0, z: z0 }); }
      if (withAction) {
        const id = k.act(P, ACTION.MOUNT, REF);
        assert.equal(await k.result(P, id), ACTION_RESULT.BUSY);
      }
      let x = x0, moved = 0, cyclo = 0;
      for (let t = 0; t < 5000 && !P.c.closed; t += 66) {
        k.T += 66; x += 10 * 0.066;
        await k.st(P, { x, z: z0, state: MODE.CYCLO, vehicleRef: REF });
        const e = P.sess.entity;
        moved = Math.max(moved, Math.hypot(e.x - x0, e.z - z0));
        if (e.mode === MODE.CYCLO) cyclo++;
      }
      await sleep(60);
      const corrected = P.corr + P.c.drain(S2C.CORRECT).length;
      assert.ok(corrected >= 1 || P.c.closed, `spoofer (action=${withAction}) never corrected or kicked in 5 s`);
      assert.ok(moved < 0.5, `spoofer (action=${withAction}) position accepted: moved ${moved.toFixed(2)} m`);
      assert.equal(cyclo, 0, 'never accepted as a cyclo rider');
    }

    // F farms the BUSY reply: every second ACTION MOUNT (BUSY) + CYCLO STATE, then a WALK STATE 8 m further east and
    // walking on at 2.9 m/s — ≈ 10.5 m/s on foot sustained for 10 s
    {
      const z0 = F.sess.entity.z;
      let x = F.sess.entity.x;
      for (let i = 0; i < 5; i++) { k.T += 66; await k.st(F, { x, z: z0 }); }
      for (let a = 0; a < 10 && !F.c.closed; a++) {
        const tk = k.T + 66;
        k.T = tk;
        const id = k.act(F, ACTION.MOUNT, REF);
        await k.st(F, { x, z: z0, state: MODE.CYCLO, vehicleRef: REF });
        await k.result(F, id);
        k.T = tk + 150;
        x += 8;
        await k.st(F, { x, z: z0 });
        for (let t = tk + 216; t < tk + 1000 && !F.c.closed; t += 66) { k.T = t; x += 2.9 * 0.066; await k.st(F, { x, z: z0 }); }
      }
      await sleep(60);
      const corrected = F.corr + F.c.drain(S2C.CORRECT).length;
      assert.ok(corrected >= 1 || F.c.closed, 'BUSY-slack farmer (≈ 10.5 m/s on foot for 10 s) never corrected');
    }
    assert.equal(s.app.get('validate').vehicles.holder(REF), B.sess, 'B keeps the claim');
  } finally { await s.app.stop(); }
});
