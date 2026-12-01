// D0-6 fix round — findings S-4 and S-5: CHAT_LOG_DAYS can never exceed the published 14-day retention (privacy.html)
// and the effective value is logged; reports stop keeping reporter_ip after 30 days and an open report nobody resolved
// is deleted after 365 days (like an actioned one; sanctions keep their history through ON DELETE SET NULL).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore } from './core_util.mjs';
import { makeAccount, recordingBus } from './helpers/safety.mjs';
import { createChat, register, POLICY, chatLogDays } from '../src/chat/index.js';

test('S-4: chatLogDays clamps to the published 14 days and falls back to it on a missing/invalid value', () => {
  assert.equal(POLICY.RETENTION_DAYS, 14);
  for (const raw of [undefined, null, '', 'abc', '0', 0, '-5', '-0.5', NaN, Infinity]) {
    assert.equal(chatLogDays(raw), 14, `invalid ${String(raw)} → 14`);
  }
  assert.equal(chatLogDays('7'), 7, 'a smaller positive value is allowed');
  assert.equal(chatLogDays(3), 3);
  assert.equal(chatLogDays('14'), 14);
  assert.equal(chatLogDays('30'), 14, 'a larger value is clamped, never honoured');
  assert.equal(chatLogDays(3650), 14);
});

test('S-4: register logs the effective retention once and warns about a clamped CHAT_LOG_DAYS', async () => {
  const s = await bootCore();
  const infos = [], warns = [];
  const logger = { info: (...a) => infos.push(a), warn: (...a) => warns.push(a), error: () => {}, child: () => logger };
  const makeApp = () => {
    const services = new Map();
    return {
      config: s.config, db: s.app.db, log: logger, metrics: undefined, bus: recordingBus(),
      has: (n) => services.has(n), get: (n) => services.get(n), provide: (n, v) => services.set(n, v),
      timers: { every: () => {}, after: () => {} }, onStop: () => {},
    };
  };
  try {
    process.env.CHAT_LOG_DAYS = '30';
    try { await register(makeApp()); } finally { delete process.env.CHAT_LOG_DAYS; }
    const info = infos.find(([msg]) => msg === 'chat retention');
    assert.ok(info, 'the effective retention is logged once at startup');
    assert.deepEqual(info[1], { days: 14 });
    const warn = warns.find(([msg]) => msg === 'CHAT_LOG_DAYS above the published 14 days — clamped');
    assert.ok(warn, 'the clamp is visible in the log');
    assert.deepEqual(warn[1], { asked: 30, days: 14 });

    // a smaller value is honoured (no warn)
    process.env.CHAT_LOG_DAYS = '7';
    try { await register(makeApp()); } finally { delete process.env.CHAT_LOG_DAYS; }
    const small = infos.filter(([msg]) => msg === 'chat retention').at(-1);
    assert.deepEqual(small[1], { days: 7 });
    assert.equal(warns.length, 1, 'no warning for a value below the published maximum');
  } finally { await s.app.stop('test'); }
});

test('S-5: purge clears reporter_ip after 30 days (open too) and deletes open reports after 365 days', async () => {
  const s = await bootCore();
  const db = s.app.db;
  try {
    const target = await makeAccount(db, 'Dich#5001');
    const ctx = JSON.stringify([{ text: 'câu chat', name: 'Ai#0001' }]);
    const ins = (status, days, ip) => db.one(`INSERT INTO reports (source, target_id, reason, context, status, at, reporter_ip)
      VALUES ('player', $1, 1, $2::jsonb, $3, now() - make_interval(days => $4), $5) RETURNING id`,
    [target, ctx, status, days, ip]);
    const open400 = await ins('open', 400, '203.0.113.1');
    const open364 = await ins('open', 364, '203.0.113.2');
    const open60 = await ins('open', 60, '203.0.113.3');
    const open31 = await ins('open', 31, '203.0.113.4');
    const open29 = await ins('open', 29, '203.0.113.5');
    const actioned366 = await ins('actioned', 366, '203.0.113.6');
    const actioned31 = await ins('actioned', 31, '203.0.113.7');
    const dismissed91 = await ins('dismissed', 91, '203.0.113.8');
    const san = await db.one(`INSERT INTO sanctions (account_id, kind, reason, source, report_id)
      VALUES ($1, 'mute', 'cũ', 'auto_report', $2) RETURNING id`, [target, open400.id]);

    const chat = createChat({ db });
    assert.equal(POLICY.OPEN_KEEP_DAYS, 365);
    await chat.purge();   // default 14 days for chat_log

    const get = async (id) => db.one('SELECT context, purged_at, reporter_ip FROM reports WHERE id = $1', [id]);
    assert.equal(await get(open400.id), null, 'an open report older than 365 days is deleted');
    assert.ok(await get(open364.id), 'an open report at 364 days is kept');
    assert.equal((await get(open60.id)).reporter_ip, null, 'reporter_ip is cleared after 30 days, open report');
    assert.equal((await get(open31.id)).reporter_ip, null, '31 days → ip cleared');
    assert.equal((await get(open29.id)).reporter_ip, '203.0.113.5', 'under 30 days the ip stays (the escalation window needs it)');
    assert.equal(await get(actioned366.id), null, 'actioned reports are still deleted after 365 days');
    assert.equal((await get(actioned31.id)).reporter_ip, null, 'a resolved report loses its ip after 30 days too');
    assert.equal(await get(dismissed91.id), null, 'dismissed reports are still deleted after 90 days');
    assert.deepEqual((await get(open60.id)).context.length, 1, 'the chat copy follows its own 30/90-day clock');
    const keptSanction = await db.one('SELECT report_id FROM sanctions WHERE id = $1', [san.id]);
    assert.ok(keptSanction, 'the sanction row survives');
    assert.equal(keptSanction.report_id, null, 'ON DELETE SET NULL keeps the ladder history');

    // a6 shape: an open report at 91 days loses its context and gets purged_at
    const open91 = await ins('open', 91, '203.0.113.9');
    await chat.purge();
    const o91 = await get(open91.id);
    assert.deepEqual(o91.context, []);
    assert.ok(o91.purged_at);
  } finally { await s.app.stop('test'); }
});
