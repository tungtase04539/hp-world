// D0-6 — report escalation + retention schedule (DOT0_SPEC §0.1, §2.4–2.5).
// Escalation: evidence alone counts; `reporter_trusted` records who was trusted and decides HOW FAR we go — with one
// trusted counted reporter the old ladder runs (never shadow), with none the target always gets the first rung (10 min)
// and every counted report of the target is marked `escalated` (top of the owner queue). Retention: chat_log 14 days,
// resolved report context 30 days, EVERY report context 90 days, dismissed 90 days, actioned 365 days.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore } from './core_util.mjs';
import { makeAccount, fakeClock, recordingBus, session, rawRequest } from './helpers/safety.mjs';
import { createChat, POLICY } from '../src/chat/index.js';
import { CHANNEL, REPORT_CODE, REPORT_REASON } from '../../js/shared/protocol.js';

// fresh server + chat service on a fake clock, so every test owns its database and the retention timer
async function boot() {
  const s = await bootCore();
  const now = fakeClock(Date.now());
  const bus = recordingBus();
  const sent = [];
  const alerts = { enabled: true, send: async (k, t) => { sent.push({ k, t }); return true; } };
  const chat = createChat({ db: s.app.db, now, bus, alerts });
  await chat.init();
  return { s, db: s.app.db, chat, now, bus, sent };
}

// target speaks once (fresh line → evidence via chatRef) and the reporters see it from 4 m away
async function speak(chat, target, name, tag) {
  const T = session(target, name, { x: 100, z: 100 });
  const line = await chat.handle(T, CHANNEL.SAY, 'xin chào mọi người');
  assert.equal(line.ok, true);
  return { T, ref: line.ref };
}

async function reporter(db, chat, tag, i, { ip, trusted = false } = {}) {
  const id = await makeAccount(db, `Bao${i}#${tag}`);
  if (trusted) await db.query(`UPDATE accounts SET created_at = now() - interval '3 days' WHERE id = $1`, [id]);
  return session(id, `Bao${i}#${tag}`, { x: 104, z: 100, ...(ip ? { ip } : {}) });
}

test('D0-6: three NEW reporters with evidence → one 10-minute mute, every counted report escalated, one owner alert', async () => {
  const { s, db, chat, now, bus, sent } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1001');
    const { ref } = await speak(chat, target, 'Dich#1001');
    const reps = [];
    for (let i = 0; i < 3; i++) reps.push(await reporter(db, chat, '1001', i, { ip: `203.0.113.${101 + i}` }));
    for (const r of reps) {
      now.advance(1500);
      assert.equal((await chat.report(r, target, REPORT_REASON.HARASSMENT, ref)).code, REPORT_CODE.OK);
    }
    assert.equal(chat.isMuted(target), true, 'muted');
    const ev = bus.of('sanction').at(-1);
    assert.equal(ev.kind, 'mute');
    assert.equal(ev.source, 'auto_report');
    assert.equal(ev.seconds, 600, 'first rung only: 10 minutes');
    const rows = (await db.query(`SELECT evidence, counts, reporter_trusted, escalated FROM reports
      WHERE target_id = $1 AND source = 'player' ORDER BY id`, [target])).rows;
    assert.equal(rows.length, 3);
    for (const r of rows) {
      assert.equal(r.evidence, true);
      assert.equal(r.counts, true, 'evidence alone counts now');
      assert.equal(r.reporter_trusted, false);
      assert.equal(r.escalated, true, 'every counted report of the target is marked');
    }
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM sanctions WHERE account_id = $1 AND source = 'auto_report'`, [target])).rows[0].n, 1);
    const auto = sent.filter((x) => x.k === 'automute');
    assert.equal(auto.length, 1, 'exactly one automute alert');
    assert.match(auto[0].t, /người báo cáo mới/);
    assert.match(auto[0].t, /10 phút/);
  } finally { await s.app.stop('test'); }
});

test('D0-6: with NO trusted reporter the target never climbs the ladder, even with prior mutes', async () => {
  const { s, db, chat, now, bus } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1002');
    await db.query(`INSERT INTO sanctions (account_id, kind, until, reason, source) VALUES
      ($1, 'mute', now() + interval '1 hour', 'cũ', 'auto_filter'),
      ($1, 'mute', now() + interval '1 hour', 'cũ', 'auto_filter')`, [target]);
    const { ref } = await speak(chat, target, 'Dich#1002');
    for (let i = 0; i < 3; i++) {
      const r = await reporter(db, chat, '1002', i, { ip: `198.51.100.${21 + i}` });
      now.advance(1500);
      assert.equal((await chat.report(r, target, 2, ref)).code, REPORT_CODE.OK);
    }
    assert.equal(chat.isMuted(target), true);
    const last = (await db.query(`SELECT kind, source, starts_at, until FROM sanctions WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [target])).rows[0];
    assert.equal(last.kind, 'mute');
    assert.equal(last.source, 'auto_report');
    // the JS fake clock and the DB clock differ by the boot time, so allow slack — but 1 h / 24 h must be excluded
    const secs = (new Date(last.until) - new Date(last.starts_at)) / 1000;
    assert.ok(secs > 300 && secs < 900, `always ~600 s — two prior mutes must not lift it (got ${secs})`);
    assert.equal(bus.of('sanction').at(-1).seconds, 600);
  } finally { await s.app.stop('test'); }
});

test('D0-6: ONE trusted counted reporter brings the ladder back (prior mutes → 24 h), escalated + exactly one alert', async () => {
  const { s, db, chat, now, bus, sent } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1003');
    await db.query(`INSERT INTO sanctions (account_id, kind, until, reason, source) VALUES
      ($1, 'mute', now() + interval '1 hour', 'cũ', 'auto_filter'),
      ($1, 'mute', now() + interval '1 hour', 'cũ', 'auto_filter')`, [target]);
    const { ref } = await speak(chat, target, 'Dich#1003');
    const reps = [];
    for (let i = 0; i < 3; i++) reps.push(await reporter(db, chat, '1003', i, { ip: `203.0.113.${31 + i}`, trusted: i === 1 }));
    for (const r of reps) {
      now.advance(1500);
      assert.equal((await chat.report(r, target, REPORT_REASON.HARASSMENT, ref)).code, REPORT_CODE.OK);
    }
    const ev = bus.of('sanction').at(-1);
    assert.equal(ev.kind, 'mute');
    assert.equal(ev.source, 'auto_report');
    assert.equal(ev.seconds, 86400, 'ladder step 3 (two prior mutes) = 24 h');
    const rows = (await db.query(`SELECT reporter_trusted, escalated FROM reports
      WHERE target_id = $1 AND source = 'player' ORDER BY id`, [target])).rows;
    assert.equal(rows.length, 3);
    assert.deepEqual(rows.map((r) => r.reporter_trusted), [false, true, false]);
    assert.ok(rows.every((r) => r.escalated));
    assert.equal(sent.filter((x) => x.k === 'automute').length, 1, 'autoSanction sends its own single alert');
  } finally { await s.app.stop('test'); }
});

test('D0-6: two reporters are below the threshold; three accounts sharing ONE public IP count once', async () => {
  const { s, db, chat, now, bus } = await boot();
  try {
    // scene A: 2 distinct reporters → nothing
    const a = await makeAccount(db, 'Dich#1004');
    const { ref } = await speak(chat, a, 'Dich#1004');
    for (let i = 0; i < 2; i++) {
      const r = await reporter(db, chat, '1004', i, { ip: `192.0.2.${11 + i}` });
      now.advance(1500);
      assert.equal((await chat.report(r, a, 2, ref)).code, REPORT_CODE.OK);
    }
    assert.equal(chat.isMuted(a), false, 'two reporters are not enough');
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM reports WHERE target_id = $1 AND escalated`, [a])).rows[0].n, 0);
    // scene B: 3 accounts, one public IP → one distinct reporter
    const b = await makeAccount(db, 'Dich#1005');
    const { ref: refB } = await speak(chat, b, 'Dich#1005');
    for (let i = 0; i < 3; i++) {
      const r = await reporter(db, chat, '1005', i, { ip: '203.0.113.77' });
      now.advance(1500);
      assert.equal((await chat.report(r, b, 2, refB)).code, REPORT_CODE.OK);
    }
    assert.equal(chat.isMuted(b), false, 'distinct accounts behind one IP count once');
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM reports WHERE target_id = $1 AND escalated`, [b])).rows[0].n, 0);
    assert.deepEqual(bus.of('sanction'), []);
  } finally { await s.app.stop('test'); }
});

test('D0-6: reports without evidence never count, even from three old distinct reporters', async () => {
  const { s, db, chat, now } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1006');
    for (let i = 0; i < 3; i++) {
      const id = await makeAccount(db, `Cu${i}#1006`);
      await db.query(`UPDATE accounts SET created_at = now() - interval '3 days' WHERE id = $1`, [id]);
      const r = session(id, `Cu${i}#1006`, { x: 900, z: 900, ip: `198.51.100.${41 + i}` });
      now.advance(1500);
      assert.equal((await chat.report(r, target, 2, 0)).code, REPORT_CODE.OK);
    }
    assert.equal(chat.isMuted(target), false);
    const rows = (await db.query(`SELECT evidence, counts, reporter_trusted, escalated FROM reports WHERE target_id = $1`, [target])).rows;
    assert.equal(rows.length, 3, 'every report still reaches the owner queue');
    for (const r of rows) {
      assert.equal(r.evidence, false);
      assert.equal(r.counts, false);
      assert.equal(r.escalated, false);
    }
  } finally { await s.app.stop('test'); }
});

test('D0-6: two concurrent reports reaching the threshold produce exactly ONE sanction row', async () => {
  const { s, db, chat, now } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1007');
    const { ref } = await speak(chat, target, 'Dich#1007');
    // two counted reports: still below the threshold
    for (let i = 0; i < 2; i++) {
      const r = await reporter(db, chat, '1007', i, { ip: `203.0.113.${61 + i}` });
      now.advance(1500);
      assert.equal((await chat.report(r, target, 2, ref)).code, REPORT_CODE.OK);
    }
    assert.equal(chat.isMuted(target), false);
    // two more arrive together: both individually reach the threshold (2 + 1 counted rows)
    const a = await reporter(db, chat, '1007', 2, { ip: '203.0.113.71' });
    const b = await reporter(db, chat, '1007', 3, { ip: '203.0.113.72' });
    now.advance(1500);
    const [r1, r2] = await Promise.all([chat.report(a, target, 2, ref), chat.report(b, target, 2, ref)]);
    assert.equal(r1.code, REPORT_CODE.OK);
    assert.equal(r2.code, REPORT_CODE.OK);
    assert.equal(chat.isMuted(target), true);
    const n = (await db.query(`SELECT count(*)::int AS n FROM sanctions WHERE account_id = $1 AND source = 'auto_report'`, [target])).rows[0].n;
    assert.equal(n, 1, 'serialized checks: the second one sees the mute and does not sanction again (a second row would push the ladder later)');
  } finally { await s.app.stop('test'); }
});

test('D0-6: a report arriving while another check is in flight is not lost (checks are serialized, not skipped)', async () => {
  const s = await bootCore();
  const db = s.app.db;
  // gate the FIRST threshold query: it has already counted (1 reporter) when the 2nd and the deciding 3rd report are filed
  let hit, release;
  const hitP = new Promise((r) => { hit = r; }), relP = new Promise((r) => { release = r; });
  let gated = false;
  const gdb = new Proxy(db, { get(t, k) {
    if (k === 'one') {
      return async (sql, p) => {
        const out = await t.one(sql, p);
        if (!gated && /bool_or\(reporter_trusted\)/.test(sql)) { gated = true; hit(); await relP; }
        return out;
      };
    }
    const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
  } });
  try {
    const now = fakeClock(Date.now());
    const chat = createChat({ db: gdb, now, bus: recordingBus() });
    await chat.init();
    const target = await makeAccount(db, 'Dich#1010');
    const { ref } = await speak(chat, target, 'Dich#1010');
    const R = [];
    for (let i = 0; i < 3; i++) R.push(await reporter(db, chat, '1010', i, { ip: `203.0.113.${81 + i}` }));
    now.advance(1500);
    const p1 = chat.report(R[0], target, 2, ref);   // gated: counts 1, then waits
    await hitP;
    now.advance(1500);
    const p2 = chat.report(R[1], target, 2, ref);
    now.advance(1500);
    const p3 = chat.report(R[2], target, 2, ref);   // the deciding report — its row exists only after p1 counted
    await new Promise((r) => setTimeout(r, 300));    // let p2/p3 insert their rows and queue their checks
    release();
    for (const r of await Promise.all([p1, p2, p3])) assert.equal(r.code, REPORT_CODE.OK);
    assert.equal(chat.isMuted(target), true, 'the third distinct reporter still triggers the mute');
    const n = (await db.query(`SELECT count(*)::int AS n FROM sanctions WHERE account_id = $1 AND source = 'auto_report'`, [target])).rows[0].n;
    assert.equal(n, 1);
  } finally { await s.app.stop('test'); }
});

test('D0-6 retention: chat_log 14 days, report context 30/90 days, dismissed 90, actioned 365 — sanctions survive', async () => {
  const { s, db, chat } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1008');
    await db.query(`INSERT INTO chat_log (ref, at, account_id, text, action) VALUES
      (1, now() - interval '15 days', $1, 'cũ', 'pass'),
      (2, now() - interval '13 days', $1, 'mới', 'pass')`, [target]);
    const ctx = JSON.stringify([{ text: 'câu cũ', name: 'Ai#0001' }]);
    const ins = (status, days) => db.one(`INSERT INTO reports (source, target_id, reason, context, status, at)
      VALUES ('player', $1, 1, $2, $3, now() - make_interval(days => $4)) RETURNING id`, [target, ctx, status, days]);
    const open91 = await ins('open', 91);
    const open60 = await ins('open', 60);
    const actioned31 = await ins('actioned', 31);
    const actioned20 = await ins('actioned', 20);
    const actioned366 = await ins('actioned', 366);
    const dismissed91 = await ins('dismissed', 91);
    const open40 = await ins('open', 40);
    const san = await db.one(`INSERT INTO sanctions (account_id, kind, reason, source, report_id)
      VALUES ($1, 'mute', 'cũ', 'auto_report', $2) RETURNING id`, [target, actioned366.id]);

    const n = await chat.purge();                      // default = POLICY.RETENTION_DAYS (14)
    assert.equal(n, 1, 'only the 15-day-old chat_log row');
    assert.deepEqual((await db.query('SELECT ref FROM chat_log WHERE account_id = $1 ORDER BY ref', [target])).rows.map((r) => Number(r.ref)), [2]);
    const get = async (id) => db.one('SELECT context, purged_at FROM reports WHERE id = $1', [id]);
    const o91 = await get(open91.id);
    assert.deepEqual(o91.context, [], 'an OPEN report loses its context after 90 days');
    assert.ok(o91.purged_at, 'purged_at is stamped');
    assert.equal((await get(open60.id)).context.length, 1, '60-day open report keeps its context');
    assert.deepEqual((await get(actioned31.id)).context, [], 'resolved context cleared after max(days, 30 days)');
    assert.equal((await get(actioned20.id)).context.length, 1, '20-day actioned report keeps its context');
    assert.equal(await get(actioned366.id), null, 'actioned reports are deleted after 365 days');
    assert.equal(await get(dismissed91.id), null, 'dismissed reports are deleted after 90 days');
    const kept = await db.one('SELECT report_id FROM sanctions WHERE id = $1', [san.id]);
    assert.ok(kept, 'the sanction row survives the report deletion (needed for the ladder)');
    assert.equal(kept.report_id, null, 'ON DELETE SET NULL');

    // SEC-6 shape: purge(30) still keeps a 40-day OPEN report's context
    await chat.purge(30);
    assert.equal((await get(open40.id)).context.length, 1);
  } finally { await s.app.stop('test'); }
});

test('D0-6 admin queue: an escalated open report sorts above self-harm flags and newer plain reports', async () => {
  const { s, db } = await boot();
  try {
    const target = await makeAccount(db, 'Dich#1009');
    const plain = await db.one(`INSERT INTO reports (source, target_id, reason, at) VALUES ('player', $1, 1, now()) RETURNING id`, [target]);
    const harm = await db.one(`INSERT INTO reports (source, target_id, reason, detail, at)
      VALUES ('filter', $1, 0, 'self_harm', now() - interval '1 minute') RETURNING id`, [target]);
    const esc = await db.one(`INSERT INTO reports (source, target_id, reason, escalated, at)
      VALUES ('player', $1, 1, true, now() - interval '2 minutes') RETURNING id`, [target]);
    const token = s.config.secrets.adminToken;
    const r = await rawRequest(s.admin + '/admin/api/reports?status=open', { headers: { authorization: 'Bearer ' + token } });
    assert.equal(r.status, 200);
    const ids = r.json.reports.map((x) => x.id);
    const iEsc = ids.indexOf(esc.id), iHarm = ids.indexOf(harm.id), iPlain = ids.indexOf(plain.id);
    assert.ok(iEsc >= 0 && iHarm >= 0 && iPlain >= 0, 'all three in the open queue');
    assert.ok(iEsc < iHarm, `escalated (${iEsc}) before self-harm (${iHarm})`);
    assert.ok(iEsc < iPlain, `escalated (${iEsc}) before newer plain (${iPlain})`);
    assert.ok(iHarm < iPlain, `self-harm (${iHarm}) before plain (${iPlain})`);
    assert.equal(r.json.reports[iEsc].escalated, true);
    assert.equal(r.json.reports[iEsc].reporter_trusted, false);
  } finally { await s.app.stop('test'); }
});

test('D0-6 POLICY: retention constants frozen at the §0.1 values', () => {
  assert.equal(POLICY.RETENTION_DAYS, 14);
  assert.equal(POLICY.RESOLVED_CONTEXT_DAYS, 30);
  assert.equal(POLICY.CONTEXT_MAX_DAYS, 90);
  assert.equal(POLICY.DISMISSED_KEEP_DAYS, 90);
  assert.equal(POLICY.ACTIONED_KEEP_DAYS, 365);
  assert.ok(Object.isFrozen(POLICY));
});
