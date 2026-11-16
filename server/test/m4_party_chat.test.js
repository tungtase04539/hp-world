await import('../../tests/net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { createChat } = await import('../src/chat/index.js');
const { fakeClock, makeAccount, session } = await import('./helpers/safety.mjs');
const { CAPS, CHANNEL, CHAT_CODE, REPORT_CODE, REPORT_REASON } = await import('../../js/shared/protocol.js');

const caps = CAPS.SOCIAL1 | (CAPS.M4 ?? 128);
const player = (id, netId = 1) => session(id, 'DongDoi#0001', {
  netId, caps, chatMode: 'preset', channel: 1, state: 'active', conn: {},
  entity: { netId, x: 1, z: 2 }, trust: { level: 1, caps: { readFree: false } },
});
const audience = (key, ...players) => ({
  matchPhrase: true, x: 1, z: 2, party: { key, recipients: players.map(p => p.accountId) },
});

test('validated PARTY moderation preserves presets, membership and private context', async () => {
  const chat = createChat({ db: null });
  const a = player('00000000-0000-4000-8000-000000000001');
  const b = player('00000000-0000-4000-8000-000000000002');
  const c = player('00000000-0000-4000-8000-000000000003');
  const ctx = audience('team-red', a, b);
  const line = await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', ctx);
  assert.equal(line.ok, true, 'server-validated PARTY quick-chat must pass moderation');
  const context = await chat.context(a.accountId, line.ref, b.accountId);
  assert.ok(context.some(l => l.ref === line.ref && l.mark && l.channel === CHANNEL.PARTY));
  assert.deepEqual(await chat.context(a.accountId, line.ref, c.accountId), []);
  assert.equal(chat.recent().some(l => l.ref === line.ref), false);
  assert.equal((await chat.handle(c, CHANNEL.PARTY, 'Đồng lòng nào!', ctx)).code, CHAT_CODE.NOT_SEATED);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!')).code, CHAT_CODE.NOT_SEATED);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', { matchPhrase: true })).code, CHAT_CODE.NOT_SEATED);
  assert.equal((await chat.handle({ ...a, caps: CAPS.SOCIAL1 }, CHANNEL.PARTY, 'Đồng lòng nào!', ctx)).code, CHAT_CODE.CHANNEL);
  assert.equal((await chat.handle(a, CHANNEL.SAY, 'Đồng lòng nào!', ctx)).code, CHAT_CODE.PRESET_ONLY,
    'match phrase exception must not grant free SAY');
});

test('PARTY route delivers only to eligible team members and rejects a foreign membership result', async () => {
  const { createPartyRoute } = await import('../src/game/match4v4/party.js');
  const { readFileSync } = await import('node:fs');
  const { decodeS2C } = await import('../../js/shared/codec.js');
  const a = player('a', 1), b = player('b', 2), enemy = player('c', 3), outsider = player('d', 4);
  const received = [];
  let blocked = false;
  const route = createPartyRoute({
    social: { blocked: (s, r) => blocked && (s === b || r === b), send: (s, bytes) => received.push([s, decodeS2C(bytes)]) },
    membership: id => id === outsider.accountId ? null : { mode: 1, team: [a, b] },
    quick: JSON.parse(readFileSync(new URL('../../content/match4v4/quick.json', import.meta.url))),
  });
  assert.equal(route.route(enemy, { text: 'Đồng lòng nào!' }).code, CHAT_CODE.NOT_SEATED);
  assert.equal(route.route(outsider, { text: 'Đồng lòng nào!' }).code, CHAT_CODE.NOT_SEATED);
  assert.equal(route.route(a, { text: 'arbitrary input' }).code, CHAT_CODE.PRESET_ONLY);
  const rt = route.route(a, { text: 'Đồng lòng nào!' });
  const chat = createChat({ db: null });
  const line = await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', rt.ctx);
  assert.equal(line.ok, true);
  assert.equal(route.deliver(a, rt, { text: line.deliverText, shadow: line.shadow, ref: line.ref }), 2);
  assert.deepEqual(received.map(([s]) => s), [a, b]);
  assert.ok(received.every(([, m]) => m.channel === CHANNEL.PARTY && m.msgRef === line.ref));
  assert.equal(b.trust.caps.readFree, false);
  received.length = 0;
  assert.equal(route.deliver(a, rt, { text: line.deliverText, shadow: true, ref: 10 }), 1);
  assert.deepEqual(received.map(([s]) => s), [a]);
  blocked = true;
  const blockedRoute = route.route(a, { text: 'Cố lên!' });
  assert.deepEqual(blockedRoute.ctx.party.recipients, [a.accountId]);
});

test('PARTY reports resolve only witnessed lines, isolate team contexts and never auto-mute presets', async () => {
  const { bootTestServer } = await import('./helpers/client.mjs');
  const { app } = await bootTestServer();
  const now = fakeClock(Date.now());
  const chat = createChat({ db: app.db, now, config: { demoReportOnly: false } });
  try {
    await chat.init();
    const players = [];
    for (let i = 0; i < 5; i++) players.push(player(await makeAccount(app.db), i + 1));
    const [a, b, c, d, enemy] = players;
    const red = audience('red', a, b, c, d);
    const line = await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', red);
    assert.equal(line.ok, true);
    now.advance(2100);
    const other = await chat.handle(a, CHANNEL.PARTY, 'Cố lên!', audience('other-match', a, enemy));
    assert.equal(other.ok, true);
    const ctx = await chat.context(a.accountId, line.ref, b.accountId);
    assert.ok(ctx.some(l => l.ref === line.ref && l.mark));
    assert.equal(ctx.some(l => l.ref === other.ref), false, 'another team/match is private even with the same sender');
    assert.deepEqual(await chat.context(a.accountId, line.ref, enemy.accountId), []);
    assert.equal((await chat.report(enemy, null, REPORT_REASON.HARASSMENT, line.ref)).code, REPORT_CODE.UNKNOWN_TARGET);
    for (const reporter of [b, c, d]) {
      const result = await chat.report(reporter, null, REPORT_REASON.HARASSMENT, line.ref);
      assert.equal(result.code, REPORT_CODE.OK);
      const row = await app.db.one('SELECT target_id,evidence,counts,context FROM reports WHERE id=$1', [result.reportId]);
      assert.equal(row.target_id, a.accountId);
      assert.equal(row.evidence, true);
      assert.equal(row.counts, false, 'match presets cannot contribute to automatic sanctions');
      assert.ok(row.context.some(l => l.ref === line.ref && l.mark));
      assert.equal(row.context.some(l => l.ref === other.ref), false);
    }
    assert.equal(chat.isMuted(a.accountId), false);
    await chat.flush();
    assert.equal(Number((await app.db.one('SELECT count(*) n FROM chat_log WHERE channel=$1', [CHANNEL.PARTY])).n), 0,
      'do not persist private lines without their audience metadata');
    await chat.sanction({ accountId: a.accountId, kind: 'mute', ms: 60000 });
    assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Ghì chặt nào!', red)).code, CHAT_CODE.MUTED);
  } finally { await app.stop(); }
});

test('PARTY duplicate and rate gates remain active', async () => {
  const now = fakeClock(), chat = createChat({ db: null, now });
  const a = player('00000000-0000-4000-8000-000000000011');
  const ctx = audience('red', a);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', ctx)).ok, true);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', ctx)).code, CHAT_CODE.DUPLICATE);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Cố lên!', ctx)).ok, true);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Ghì chặt nào!', ctx)).code, CHAT_CODE.RATE);
  now.advance(2100);
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Ghì chặt nào!', ctx)).ok, true);
});

test('PARTY shadow and rejected safety lines remain private; mute still rejects presets', async () => {
  const chat = createChat({ db: null });
  const a = player('00000000-0000-4000-8000-000000000021');
  const b = player('00000000-0000-4000-8000-000000000022');
  const ctx = audience('red', a, b);
  assert.equal(chat.handleRateLimited({ ...a, caps: CAPS.SOCIAL1 }, CHANNEL.PARTY, 'mình muốn tự tử', 2000).code,
    CHAT_CODE.CHANNEL, 'clients without negotiated M4 keep the original rejection path');
  await chat.sanction({ accountId: a.accountId, kind: 'shadow', ms: 60000 });
  const line = await chat.handle(a, CHANNEL.PARTY, 'Đồng lòng nào!', ctx);
  assert.equal(line.ok, true);
  assert.equal(line.shadow, true);
  assert.deepEqual(await chat.context(a.accountId, line.ref, b.accountId), []);
  assert.ok((await chat.context(a.accountId, line.ref, a.accountId)).some(l => l.ref === line.ref));
  assert.equal((await chat.report(b, null, REPORT_REASON.HARASSMENT, line.ref)).code, REPORT_CODE.UNKNOWN_TARGET);
  await chat.sanction({ accountId: a.accountId, kind: 'mute', ms: 60000 });
  assert.equal((await chat.handle(a, CHANNEL.PARTY, 'Cố lên!', ctx)).code, CHAT_CODE.MUTED);
  const rejected = chat.handleRateLimited(a, CHANNEL.PARTY, 'mình muốn tự tử', 2000);
  assert.equal(rejected.code, CHAT_CODE.RATE);
  assert.equal(rejected.support, true);
  assert.ok(rejected.ref > 0);
  assert.deepEqual(await chat.context(a.accountId, rejected.ref, b.accountId), []);
  assert.equal(chat.recent().length, 0);
});
