// MOVE-BUSY-MOUNT-MODE-POINT regression (finding severity 2): an honest client mounts a shared cyclo/boat
// optimistically (js/main.js sets pState.mounted before js/net/net.js sends ACTION MOUNT), so until the BUSY reply
// arrives its STATEs carry CYCLO/BOAT + a ref held by ANOTHER session. Before the fix each was scored MV.MODE (+1
// point, CORRECT above 5, kick above 20) and the force-dismount after BUSY could add a SPEED point, so pressing E a
// few times on a busy vehicle rubber-banded/kicked an honest player.
//   A. an optimistic mount STATE whose claim fails only for a busy ref is DROPPED inside a short grace (never scored,
//      recorded or accepted) — honest E-spam at 1/s stays at 0 points, 0 CORRECT, and the post-BUSY WALK is accepted
//      with the one mount-change allowance the visual mount+dismount deserves;
//   B. spoofing a busy ref outside the grace is scored exactly as before → still corrected (core_session.test.js and
//      move_busy_mount_acc.test.js);
//   C. farming BUSY replies (ACTION MOUNT only) does not buy mount slack on foot → 8 m jumps are still corrected.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, clk, sleep } from './core_util.mjs';
import { MoveCheck, MV, MCF, MOVE } from '../../js/shared/move.js';
import { MODE } from '../../js/shared/constants.js';
import { S2C, ACTION, EVENT, ACTION_RESULT } from '../../js/shared/protocol.js';
import { SPAWNS } from '../../js/shared/spawns.js';

const OPERA = SPAWNS[0];
// place the account, then let the session start at that spot
async function placed(s, nick, x, z) {
  const g = await guest(s, nick);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
const isAction = (reqId) => (m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId;

test('MoveCheck: a forced mount change gets MOUNT_SLACK_M once and stops the 1 s window there', () => {
  const mk = () => {
    const mc = new MoveCheck();
    mc.reset(0, 0, MODE.WALK, 1000, false);
    assert.equal(mc.check(5000, 0, 0, MODE.WALK, 1030, MCF.SKIP_SURFACE), MV.OK);
    assert.equal(mc.check(5066, 1, 0, MODE.WALK, 1096, MCF.SKIP_SURFACE), MV.OK);
    return mc;
  };
  // control: the 4 m dismount step is a SPEED violation without the flag (old behaviour)
  const plain = mk();
  assert.equal(plain.check(5132, 5, 0, MODE.WALK, 1162, MCF.SKIP_SURFACE), MV.SPEED);
  // flagged: the same step is the mount change the server dropped (MOUNT_SLACK_M), so it is accepted
  const mc = mk();
  assert.equal(mc.check(5132, 5, 0, MODE.WALK, 1162, MCF.SKIP_SURFACE | MCF.MOUNT_CHANGE), MV.OK);
  // the window of the following samples starts at the flagged sample, not 4 m behind it
  assert.equal(mc.check(5198, 5.5, 0, MODE.WALK, 1228, MCF.SKIP_SURFACE), MV.OK);
  assert.ok(MOVE.MOUNT_SLACK_M >= 4.5, 'covers the honest ≤ 5 m force-dismount spot');
});

test('honest E-spam at 1/s on a busy shared cyclo: 0 points, 0 CORRECT, post-BUSY WALK accepted', async () => {
  const s = await bootCore();
  try {
    // another session holds cyclo #5 for the whole test
    const B = await connectPlayer(s, 'Chu xe', { auth: await placed(s, 'Chu xe', OPERA.x + 8, OPERA.z) });
    B.c.action(1, ACTION.MOUNT, 5);
    assert.deepEqual((await B.c.wait(isAction(1))).args, [1, ACTION_RESULT.OK]);
    const A = await connectPlayer(s, 'Khach', { auth: await placed(s, 'Khach', OPERA.x, OPERA.z) });
    const sess = s.app.get('sessions').get(A.account.id);
    let t = clk();
    let p = { x: OPERA.x, z: OPERA.z };          // the last accepted walking position (pre-mount spot)
    for (let i = 0; i < 10; i++) {
      // optimistic mount: the ACTION is sent first (WebSocket order), the client already sits at the seat
      const seat = { x: p.x - 2, z: p.z + 1.8 };                     // ≤ 4.5 m from the pre-mount spot
      A.c.action(100 + i, ACTION.MOUNT, 5);
      t += 16; A.c.state({ clientMs: t, x: seat.x, z: seat.z, state: MODE.CYCLO, vehicleRef: 5 });
      await sleep(66);
      t += 66; A.c.state({ clientMs: t, x: seat.x, z: seat.z, state: MODE.CYCLO, vehicleRef: 5 });
      assert.deepEqual((await A.c.wait(isAction(100 + i))).args, [100 + i, ACTION_RESULT.BUSY]);
      // BUSY arrived: force-dismount beside the vehicle, ≤ 5 m from the pre-mount spot, then walk normally
      const spot = { x: p.x + (i % 2 ? -4.5 : 4.5), z: p.z };       // a jump the old server scored as SPEED
      A.c.action(200 + i, ACTION.DISMOUNT, 5);
      t += 16; A.c.state({ clientMs: t, x: spot.x, z: spot.z, state: MODE.WALK });
      await sleep(80);
      if (i === 0) {
        assert.ok(Math.abs(sess.entity.x - spot.x) < 0.1 && Math.abs(sess.entity.z - spot.z) < 0.1,
          'the post-BUSY WALK STATE is accepted with the mount-change allowance');
      }
      for (let k = 1; k <= 8; k++) {
        await sleep(60); t += 60;
        A.c.state({ clientMs: t, x: spot.x + (i % 2 ? -0.1 : 0.1) * k, z: spot.z, state: MODE.WALK });
      }
      p = { x: spot.x + (i % 2 ? -0.8 : 0.8), z: spot.z };
      await sleep(300);                                             // ~1 E press per second
    }
    await sleep(300);
    assert.equal(A.c.drain(S2C.CORRECT).length, 0, 'no CORRECT for honest E-spam');
    assert.equal(sess.v.corrections, 0, `corrections: ${sess.v.corrections}`);
    assert.equal(sess.v.counts[6] || 0, 0, 'no MODE violation: every optimistic mount STATE was dropped');
    assert.ok(sess.v.pointsNow < 0.5, `points: ${sess.v.pointsNow}`);
    assert.equal(sess.state, 'active', 'the honest player was not kicked');
    assert.ok(sess.v.accepted > 0, 'normal walking samples were accepted');
    assert.ok(Math.abs(sess.entity.x - p.x) < 0.5 && Math.abs(sess.entity.z - p.z) < 0.5, 'entity follows the walking');
  } finally { await s.app.stop(); }
});

test('farming BUSY replies does not buy mount slack on foot: 8 m jumps are still corrected', async () => {
  const s = await bootCore();
  try {
    const B = await connectPlayer(s, 'Giu xe 2', { auth: await placed(s, 'Giu xe 2', OPERA.x + 8, OPERA.z) });
    B.c.action(1, ACTION.MOUNT, 5);
    assert.deepEqual((await B.c.wait(isAction(1))).args, [1, ACTION_RESULT.OK]);
    const C = await connectPlayer(s, 'Nhay chan', { auth: await placed(s, 'Nhay chan', OPERA.x, OPERA.z) });
    const sess = s.app.get('sessions').get(C.account.id);
    let t = clk(), x = OPERA.x;
    for (let i = 0; i < 8; i++) {
      C.c.action(10 + i, ACTION.MOUNT, 5);                           // farm a BUSY reply …
      assert.deepEqual((await C.c.wait(isAction(10+i))).args, [10 + i, ACTION_RESULT.BUSY]);
      await sleep(20);
      x += 8; t += 1000;
      C.c.state({ clientMs: t, x, z: OPERA.z, state: MODE.WALK });   // … then jump 8 m on foot
      await sleep(200); // Stay inside the 5/s ACTION budget; test movement, not silently dropped rate-limited actions.
    }
    await sleep(300);
    assert.ok(C.c.drain(S2C.CORRECT).length >= 1 || sess.v.corrections >= 1, '8 m/s on foot must still be corrected');
    assert.ok(sess.v.pointsNow > 0 || sess.v.corrections >= 1, 'the jumps were scored, not dropped');
  } finally { await s.app.stop(); }
});
