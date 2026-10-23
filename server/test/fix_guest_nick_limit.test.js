// Load-test finding (Đợt 2): the per-device guest limiter (burst 5, 1 per 12 min) ran BEFORE the nickname filter,
// so a player whose names were refused 5 times was locked out of guest creation. Now the (pure, no-DB) nickname
// check runs first and only a valid name that goes on to create a guest spends the device token.
// Also: the load-test bots' nicknames always pass that same filter (56/1,200 were refused before).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, post, deviceId } from './core_util.mjs';
import { normalize as normalizeText, checkNickname } from '../../js/shared/textfilter.js';
import { botNick } from '../bots/lib/bot.mjs';

const BAD = 'Trang109';   // read as personal info by the filter (the bots' old failing pattern)

test('guest: refused nicknames do not spend the device token; valid creations stay limited at 5', async () => {
  assert.equal(checkNickname(normalizeText(BAD)).ok, false, 'fixture name must be refused by the filter');
  const s = await bootCore();
  try {
    const dev = deviceId();
    for (let i = 0; i < 6; i++) {
      const r = await post(s, '/v1/auth/guest', { nickname: BAD, deviceId: dev, ageBand: '18+' });
      assert.equal(r.status, 400, `refusal ${i + 1}`); assert.equal(r.body.error, 'nickname_invalid', `refusal ${i + 1}`);
    }
    let r = await post(s, '/v1/auth/guest', { nickname: 'TenHopLe', deviceId: dev, ageBand: '18+' });
    assert.equal(r.status, 200, JSON.stringify(r.body));

    const dev2 = deviceId();
    for (let i = 0; i < 5; i++) {
      r = await post(s, '/v1/auth/guest', { nickname: `Khach${i}`, deviceId: dev2, ageBand: '18+' });
      assert.equal(r.status, 200, `creation ${i + 1}: ${JSON.stringify(r.body)}`);
    }
    r = await post(s, '/v1/auth/guest', { nickname: 'Khach5', deviceId: dev2, ageBand: '18+' });
    assert.equal(r.status, 429); assert.equal(r.body.error, 'rate_limited');
  } finally { await s.app.stop(); }
});

test('bots: every generated nickname passes the server nickname filter', () => {
  const seen = new Set();
  for (let idx = 0; idx < 5000; idx++) {
    const nick = botNick(idx);
    const r = checkNickname(normalizeText(nick));
    assert.ok(r?.ok, `${idx}: ${nick} → ${r?.reason}`);
    seen.add(nick);
  }
  assert.equal(seen.size, 5000, 'names stay unique per bot index');
});
