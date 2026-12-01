import test from 'node:test';
import assert from 'node:assert/strict';
import { SOLO_NPC_IDENTITY_VERSION, createSoloNpcIdentity } from '../../js/v2/solo/npc_identity.js';

test('NX148 identity defaults match the exact NPC80 nullish fallback and expose a frozen lease', () => {
  assert.equal(SOLO_NPC_IDENTITY_VERSION, 'solo-npc-identity/1');
  for (const game of [undefined, {}, { net: null }, { net: { online: false } },
    { net: { hudIdentity: () => ({}) } }, { net: { hudIdentity: () => ({ playerId: null }) } }]) {
    const lease = createSoloNpcIdentity(game);
    assert.ok(Object.isFrozen(lease)); assert.deepEqual(Object.keys(lease), ['accountId', 'current']);
    assert.equal(lease.accountId, 'solo'); assert.equal(lease.current(), true);
  }
  const game = { net: { online: false, hudIdentity: () => ({ playerId: 'Cached_A:1-x.y' }) } };
  const lease = createSoloNpcIdentity(game);
  assert.equal(lease.accountId, game.net?.hudIdentity?.().playerId ?? 'solo');
  assert.equal(lease.current(), true);
  assert.throws(() => { lease.accountId = 'B'; }, TypeError);
});

test('NX148 account and offline-mode mismatches terminally invalidate the captured identity', () => {
  let account = 'A'; const game = { v2: { search: '?v2=0' }, net: { online: false, hudIdentity: () => ({ playerId: account }) } };
  const a = createSoloNpcIdentity(game);
  account = 'B'; assert.equal(a.current(), false); account = 'A'; assert.equal(a.current(), false);
  const b = createSoloNpcIdentity(game); assert.equal(b.current(), true);
  game.net.online = true; assert.equal(b.current(), false); game.net.online = false; assert.equal(b.current(), false);
  const c = createSoloNpcIdentity(game); assert.equal(c.current(), true);
  game.net.hudIdentity = () => { throw Error('identity_unavailable'); };
  assert.equal(c.current(), false); game.net.hudIdentity = () => ({ playerId: 'A' }); assert.equal(c.current(), false);
});

test('NX148 online identity construction returns null without inspecting offline identity or storage', () => {
  for (const online of [true, 1, 'online']) {
    const game = { v2: { search: '?v2=0' }, net: { online, hudIdentity: () => assert.fail('offline identity read while online') } };
    Object.defineProperty(game, 'storage', { get: () => assert.fail('storage access') });
    assert.equal(createSoloNpcIdentity(game), null);
  }
});

test('NX148 empty/malformed captured identities fail closed without falling back or reviving', () => {
  for (const playerId of ['', ' ', ' A', 'A ', 'A/B', '_A', 'x'.repeat(161), 0, false, {}, [], Symbol('invalid')]) {
    let account = playerId;
    const lease = createSoloNpcIdentity({ net: { hudIdentity: () => ({ playerId: account }) } });
    assert.equal(lease.accountId, playerId, 'captured evidence is never rewritten');
    assert.equal(lease.current(), false); account = 'solo'; assert.equal(lease.current(), false);
  }
  for (const hudIdentity of [() => undefined, () => null, () => { throw Error('unavailable'); }]) {
    const lease = createSoloNpcIdentity({ net: { hudIdentity } });
    assert.equal(lease.current(), false);
  }
});

// Paired with the v2=0 terminal HUD/offline table above.
test('NX148 enabled-device first HUD identity survives A to B to A and unadvertised online', () => {
  let account = 'A'; const game = { v2: { search: '?v2=1' }, net: { online: false, cfg: {}, hudIdentity: () => ({ playerId: account }), economyAccountId: () => 'server-A' } };
  const a = createSoloNpcIdentity(game);
  for (const value of ['B', 'A']) { account = value; assert.equal(a.current(), true); assert.equal(createSoloNpcIdentity(game).accountId, 'A'); }
  game.net.hudIdentity = () => { throw Error('later HUD unavailable'); }; assert.equal(a.current(), true);
  game.net.online = true; assert.equal(a.current(), true);
  game.net.cfg.v2 = true; assert.equal(a.current(), false);
  game.net.cfg.v2 = false; assert.equal(a.current(), false, 'authority loss is terminal');
  assert.equal(createSoloNpcIdentity(game).accountId, 'A');
});
