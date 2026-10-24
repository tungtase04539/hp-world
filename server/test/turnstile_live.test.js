import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyTurnstile } from '../src/api/operations.js';
// Public official fixtures, never production credentials. Opt-in network test.
test('Cloudflare Siteverify official accept/reject keys over real HTTPS', { skip: process.env.CF_TURNSTILE_LIVE_TEST !== '1' }, async () => {
  assert.equal(await verifyTurnstile({ secret: '1x0000000000000000000000000000000AA', token: 'XXXX.DUMMY.TOKEN.XXXX', ip: '127.0.0.1' }), true);
  assert.equal(await verifyTurnstile({ secret: '2x0000000000000000000000000000000AA', token: 'XXXX.DUMMY.TOKEN.XXXX', ip: '127.0.0.1' }), false);
});
