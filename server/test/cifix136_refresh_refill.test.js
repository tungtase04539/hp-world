await import('../../tests/net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';

const { bootCore, post, guest } = await import('./core_util.mjs');
const { AUTH, hashToken, purgeRefreshTokens } = await import('../src/api/auth.js');

// Replay the existing HTTP/DB scenario itself, so this regression catches a
// clock fixture that still relies on the zero-cost take rejected by NX315b.
const fixture = new URL('./fix_auth_refresh_growth_own.test.js', import.meta.url);
const source = readFileSync(fixture, 'utf8');

test('CIFIX136 refresh growth fixture refills through valid, non-debiting retries', { timeout: 90000 }, async () => {
  const refills = [];
  const checkedBoot = async () => {
    const s = await bootCore();
    for (const name of ['refreshAccount', 'refreshToken']) {
      const limiter = s.app.get('ratelimit').http[name];
      const take = limiter.take, retry = limiter.retryAfterS;
      limiter.take = (key, now, n = 1) => {
        assert.ok(Number.isFinite(n) && n > 0, 'refresh fixture must not refill with a zero-cost take');
        return take(key, now, n);
      };
      limiter.retryAfterS = (key, now, n = 1) => {
        const size = limiter.size;
        const result = retry(key, now, n);
        assert.equal(limiter.size, size, 'retry must not allocate or evict a bucket');
        if (result === 0) refills.push(name);
        return result;
      };
    }
    return s;
  };

  const cases = [];
  // Preserve line numbers and every callback/assertion; supply the original
  // imports explicitly instead of registering the legacy file as another suite.
  compileFunction(source.replace(/^import [^\n]*$/gm, ''), [
    'test', 'assert', 'crypto', 'bootCore', 'post', 'guest', 'AUTH', 'hashToken', 'purgeRefreshTokens',
  ], { filename: fixture.pathname })(
    (name, run) => cases.push({ name, run }), assert, crypto, checkedBoot, post, guest, AUTH, hashToken, purgeRefreshTokens,
  );
  const scenario = cases.find(({ name }) => name.startsWith('refresh: per-account limit'));
  assert.equal(typeof scenario?.run, 'function', 'the real rotation-chain scenario must be replayed');
  await scenario.run(); // Its finally block stops the real server, including on failure.
  assert.deepEqual(refills, ['refreshAccount', 'refreshToken', 'refreshAccount', 'refreshAccount', 'refreshAccount']);
});
