// R-1 — Erase / age-change races during HELLO (DOT0_SPEC §0.1, §2.6, §2.7; D0-15).
// admit() reads the account, then awaits playtime.blocked() and latestSanctionMs(). An erase or a 'u12' declaration
// that commits while the HELLO is parked used to be invisible: a live session was created from stale data (erased
// nickname/avatar in the city; an under-12 playing with the 18+ rules). A HELLO arriving after the erase committed
// also answered BANNED instead of KICK(ACCOUNT_DELETED=9) + 4009.
//
// The blocked() gate below is a stand-in for a slow DB round trip: it parks admit exactly between the row read and
// the session creation, which is where the review reproduced the defect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, joinTicket, post, sleep, Client } from './core_util.mjs';
import { eraseAccount } from '../src/admin/erase.js';
import { S2C, SYS, CLOSE, KICK_REASON } from '../../js/shared/protocol.js';

// Replace playtime.blocked() with a version that parks the first HELLO until release() is called, then delegates to
// the real implementation (the account may be gone by then — the real check then reads the playtime_daily row).
function gateBlocked(s) {
  const p = s.app.get('playtime');
  const orig = p.blocked;
  let release;
  let seen;
  const gate = new Promise((r) => { release = r; });
  const parked = new Promise((r) => { seen = r; });
  p.blocked = async (...args) => { seen(); await gate; return orig.apply(p, args); };
  return { packedP: parked, release };
}

const closedWith = (c) => Promise.race([c.closedP, sleep(3000).then(() => ({ code: 'timeout' }))]);

test('R-1a: erase committed while HELLO is parked → SYS KICK(9) + 4009, no session for the erased account', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'BiXoaTruoc');
    const j = await joinTicket(s, g.accessToken);
    assert.equal(j.status, 200);

    const gate = gateBlocked(s);
    const c = await Client.open(s.ws + '/play');
    c.hello(j.body.ticket);
    await gate.packedP;                                     // admit is parked after loadPlayer()

    await eraseAccount(s.app, g.account.id);                // kick (nothing yet) → commit status = 'deleted'
    gate.release();

    const sys = await c.op(S2C.SYSTEM, 5000);
    assert.equal(sys.code, SYS.KICK, 'SYSTEM KICK, never BANNED');
    assert.equal(sys.arg, KICK_REASON.ACCOUNT_DELETED);
    assert.equal(KICK_REASON.ACCOUNT_DELETED, 9);
    assert.equal((await closedWith(c)).code, CLOSE.KICKED);
    assert.equal(s.app.get('sessions').get(g.account.id), null, 'no live session was created from the stale row');
  } finally { await s.app.stop(); }
});

test('R-1b: age lowered to u12 while HELLO is parked → SYS KICK(ADMIN) + 4009, no 18+ session', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'HaTuoiTruoc');               // starts as 18+
    const j = await joinTicket(s, g.accessToken);
    assert.equal(j.status, 200);

    const gate = gateBlocked(s);
    const c = await Client.open(s.ws + '/play');
    c.hello(j.body.ticket);
    await gate.packedP;

    // the player (or a parent) declares 'u12' while the HELLO waits: no session exists yet, so the route cannot kick
    const r = await post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: 'u12' });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, 'age_blocked');
    gate.release();

    const sys = await c.op(S2C.SYSTEM, 5000);
    assert.equal(sys.code, SYS.KICK);
    assert.equal(sys.arg, KICK_REASON.ADMIN);
    assert.equal((await closedWith(c)).code, CLOSE.KICKED);
    const live = s.app.get('sessions').get(g.account.id);
    assert.equal(live, null, 'no live session with the stale 18+ band');
    assert.equal(await s.app.db.one('SELECT age_band FROM accounts WHERE id = $1', [g.account.id]).then((x) => x.age_band), 'u12');
  } finally { await s.app.stop(); }
});

test('R-1c: HELLO with a ticket issued before the erase → SYS KICK(9) + 4009, not BANNED / AUTH_FAILED', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'DaXoaRoi');
    const j = await joinTicket(s, g.accessToken);          // ticket lives 60 s; the erase lands before the HELLO
    assert.equal(j.status, 200);
    await eraseAccount(s.app, g.account.id);

    const c = await Client.open(s.ws + '/play');
    c.hello(j.body.ticket);
    const sys = await c.op(S2C.SYSTEM, 5000);
    assert.equal(sys.code, SYS.KICK);
    assert.notEqual(sys.code, SYS.BANNED);
    assert.notEqual(sys.code, SYS.AUTH_FAILED);
    assert.equal(sys.arg, KICK_REASON.ACCOUNT_DELETED);
    assert.equal((await closedWith(c)).code, CLOSE.KICKED);
  } finally { await s.app.stop(); }
});
