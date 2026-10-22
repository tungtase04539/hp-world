// D1-6b — dịch vụ tin cậy + CAPS (DOT1_SPEC §0.1, §2.2, §2.6, §2.8).
// The SERVER computes the level from the account row + its own clock; the client only says "I understand SOCIAL1"
// (ACTION CAPS) and receives EVENT TRUST. These tests cover the handshake, the three levels, the decay paths
// (sanction, inactivity, backlog), the first-reached columns and the trusted-reporter rule of chat.report.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, post, connectPlayer, Client, sleep } from './core_util.mjs';
import { S2C, SYS, EVENT, ACTION, ACTION_RESULT, CAPS, CHAT_MODE, CHAT_MODE_REASON, TRUST_CAP_BIT } from '../../js/shared/protocol.js';

// Explicit ladder thresholds (they win over bootCore()'s Đợt 0 aliases): L1 = 24 h + 60 min, L2 = 72 h + 120 min.
const REAL_TRUST = {
  TRUST_L1_MIN_ACCOUNT_AGE_H: '24', TRUST_L1_MIN_PLAY_S: '3600',
  TRUST_L2_MIN_ACCOUNT_AGE_H: '72', TRUST_L2_MIN_PLAY_S: '7200',
};
const DAY = 86_400_000;

const chatModeEvent = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE, ms);
const trustEvent = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.TRUST, ms);
const actionResult = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT, ms);
const levelOf = (s, g) => s.app.get('sessions').get(g.account.id).trust.level;
const sessionOf = (s, g) => s.app.get('sessions').get(g.account.id);

async function accountWith(s, nick, { ageH = 0, playS = 0 } = {}) {
  const g = await guest(s, nick);
  if (ageH || playS) {
    await s.app.db.query(
      `UPDATE accounts SET created_at = now() - make_interval(hours => $2), play_seconds = $3 WHERE id = $1`,
      [g.account.id, ageH, playS]);
  }
  return g;
}
async function joinAs(s, nick, opts) {
  const g = await accountWith(s, nick, opts);
  const p = await connectPlayer(s, nick, { auth: g });
  return { ...p, auth: g };
}
async function waitRow(s, id, pred, tries = 25) {
  for (let i = 0; i < tries; i++) {
    const r = await s.app.db.one(
      'SELECT trust_l1_at, trust_l2_at, trust_free_at FROM accounts WHERE id = $1', [id]);
    if (r && pred(r)) return r;
    await sleep(40);
  }
  return s.app.db.one('SELECT trust_l1_at, trust_l2_at, trust_free_at FROM accounts WHERE id = $1', [id]);
}

test('ACTION CAPS: ACTION_RESULT OK + EVENT TRUST; without CAPS no EVENT TRUST is ever sent', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'CoCaps');
    assert.deepEqual((await chatModeEvent(A.c)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    await sleep(100);
    assert.equal(A.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.TRUST).length, 0, 'no CAPS → no TRUST');

    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    const ar = await actionResult(A.c);
    assert.deepEqual(ar.args, [1, ACTION_RESULT.OK]);
    const tr = await trustEvent(A.c);
    assert.deepEqual(tr.args.slice(0, 6), [2, -1, 0, 0, 0, CHAT_MODE_REASON.NONE], JSON.stringify(tr.args));
    assert.ok(tr.args[6] & TRUST_CAP_BIT.FREE_SAY, 'level 2 grants free text: ' + tr.args[6]);
    assert.equal(sessionOf(s, A).caps, CAPS.SOCIAL1);

    // an unknown/empty capability mask is INVALID and never opens the social channel
    A.c.action(2, ACTION.CAPS, 0, 0);
    assert.deepEqual((await actionResult(A.c)).args, [2, ACTION_RESULT.INVALID]);
  } finally { await s.app.stop(); }
});

test('CAPS belongs to the connection: RESUME resets it and the client must handshake again', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'CapsLai');
    await chatModeEvent(A.c);
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    await trustEvent(A.c);
    await A.c.terminate();
    await sleep(100);

    const R = await Client.open(s.ws + '/play');
    R.hello('', A.welcome.resumeToken);
    await R.op(S2C.WELCOME);
    await R.op(S2C.WORLD);
    assert.equal((await R.op(S2C.SYSTEM)).code, SYS.RESUMED);
    await chatModeEvent(R);                       // one fresh CHAT_MODE after RESUMED
    await sleep(100);
    assert.equal(sessionOf(s, A).caps, 0, 'attach() reset the capability bits');
    assert.equal(R.drain(S2C.EVENT).filter((m) => m.type === EVENT.TRUST).length, 0, 'no TRUST before the new CAPS');
    R.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await trustEvent(R)).args[0], 2);
    await R.close();
  } finally { await s.app.stop(); }
});

test('three levels from the account row + server clock: 0 new, 1 known, 2 local', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const A = await joinAs(s, 'MoiDen', { ageH: 1, playS: 100 });
    const m0 = await chatModeEvent(A.c);
    assert.deepEqual(m0.args.slice(0, 2), [CHAT_MODE.PRESET, CHAT_MODE_REASON.NEW_ACCOUNT]);
    assert.equal(levelOf(s, A), 0);

    const B = await joinAs(s, 'NguoiQuen', { ageH: 25, playS: 3700 });
    assert.equal((await chatModeEvent(B.c)).args[0], CHAT_MODE.PRESET);
    assert.equal(levelOf(s, B), 1);
    assert.equal(sessionOf(s, B).trust.caps.teaInvite, true, 'level 1 may send iced-tea invitations');
    assert.equal(sessionOf(s, B).trust.caps.freeSay, false, 'level 1 may not type free text');

    const C = await joinAs(s, 'NguoiPho', { ageH: 96, playS: 8000 });
    assert.deepEqual((await chatModeEvent(C.c)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    assert.equal(levelOf(s, C), 2);
  } finally { await s.app.stop(); }
});

test('a mute mid-session drops the level to 0 at once with reason SANCTION', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'BiKhoa');
    await chatModeEvent(A.c);
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await trustEvent(A.c)).args[0], 2);
    const sanc = await s.app.get('chat').sanction({ accountId: A.account.id, kind: 'mute', ms: 60_000 });
    assert.ok(sanc.id);
    const tr = await trustEvent(A.c);
    assert.equal(tr.args[0], 0);
    assert.equal(tr.args[5], CHAT_MODE_REASON.SANCTION);
    assert.equal(sessionOf(s, A).trust.caps.freeSay, false);
  } finally { await s.app.stop(); }
});

test('expired auto_* locks cost nothing; an expired admin mute still keeps the account out of the clean window', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const trust = s.app.get('trust');
    const ins = (id, source, until, reportId = null) => s.app.db.query(
      `INSERT INTO sanctions (account_id, kind, source, starts_at, until, report_id)
       VALUES ($1, 'mute', $2, now() - interval '2 hours', $3, $4)`,
      [id, source, until, reportId]);

    // auto_report, expired, its report never actioned → NOT counted
    const A = await accountWith(s, 'AutoCu', { ageH: 96, playS: 8000 });
    await ins(A.account.id, 'auto_report', new Date(Date.now() - 3_600_000));
    const iA = await trust.inputs(A.account.id);
    assert.equal(iA.lastSanctionMs, 0, 'an expired automatic lock with an unconfirmed report costs nothing');
    const pA = await connectPlayer(s, 'AutoCu', { auth: A });
    await chatModeEvent(pA.c);
    assert.equal(levelOf(s, pA), 2);

    // admin, expired → counted (value = its end), still inside the 14-day clean window → level 0 / SANCTION
    const B = await accountWith(s, 'PhatCu', { ageH: 96, playS: 8000 });
    await ins(B.account.id, 'admin', new Date(Date.now() - 3_600_000));
    const iB = await trust.inputs(B.account.id);
    assert.ok(iB.lastSanctionMs > 0 && iB.lastSanctionMs <= Date.now(), 'the END of the sanction is the clock: ' + iB.lastSanctionMs);
    const pB = await connectPlayer(s, 'AdminCu', { auth: B });
    assert.equal((await chatModeEvent(pB.c)).args[1], CHAT_MODE_REASON.SANCTION);
    assert.equal(levelOf(s, pB), 0);

    // auto_report, expired, but the owner CONFIRMED the linked report → counted like a normal sanction
    const C = await accountWith(s, 'DaXacNhan', { ageH: 96, playS: 8000 });
    const rep = await s.app.db.one(
      `INSERT INTO reports (source, target_id, status, resolved_at, at) VALUES ('player', $1, 'actioned', now(), now()) RETURNING id`,
      [C.account.id]);
    await ins(C.account.id, 'auto_report', new Date(Date.now() - 3_600_000), rep.id);
    const iC = await trust.inputs(C.account.id);
    assert.ok(iC.lastSanctionMs > 0, 'a confirmed report turns the automatic lock into a counted sanction');
    assert.equal(iC.actionedReports, 1);
  } finally { await s.app.stop(); }
});

test('away ≥ TRUST_INACTIVE_DAYS resets trust_since at admit — even after /v1/auth/refresh', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const g = await guest(s, 'VangLau');
    const id = g.account.id;
    await s.app.db.query(
      `UPDATE accounts SET created_at = now() - interval '120 days', trust_since = now() - interval '100 days',
              trust_l1_at = now() - interval '90 days', trust_l2_at = now() - interval '90 days',
              trust_free_at = now() - interval '90 days', play_seconds = 9000,
              last_play_at = now() - interval '61 days', last_seen = now() - interval '61 days'
        WHERE id = $1`, [id]);
    const r = await post(s, '/v1/auth/refresh', { refreshToken: g.refreshToken });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const before = await s.app.db.one('SELECT last_play_at FROM accounts WHERE id = $1', [id]);
    assert.ok(Date.now() - new Date(before.last_play_at).getTime() > 60 * DAY, 'refresh never stamps last_play_at');

    const p = await connectPlayer(s, 'VangLau', { auth: { accessToken: r.body.accessToken, account: g.account } });
    await chatModeEvent(p.c);
    const row = await s.app.db.one('SELECT trust_since, trust_l1_at, trust_l2_at, trust_free_at FROM accounts WHERE id = $1', [id]);
    assert.ok(Date.now() - new Date(row.trust_since).getTime() < 60_000, 'trust_since restarted at the return');
    assert.equal(row.trust_l1_at, null);
    assert.equal(row.trust_l2_at, null);
    assert.equal(row.trust_free_at, null);
    assert.equal(levelOf(s, p), 0, 'a bought/hijacked old account starts the ladder over');
  } finally { await s.app.stop(); }
});

test('backlog valve: distinct evidenced pairs, one reporter cannot fill it, veterans keep level 2, bench free text held back', async () => {
  const s = await bootCore({ ...REAL_TRUST, TRUST_BACKLOG_OPEN_MAX: '1', TRUST_REFRESH_S: '1' });
  try {
    const trust = s.app.get('trust');
    const reporter = await guest(s, 'NguoiBao');
    const t1 = await guest(s, 'BiBao1');
    const t2 = await guest(s, 'BiBao2');
    const ins = (target) => s.app.db.query(
      `INSERT INTO reports (source, reporter_id, target_id, status, evidence, at)
       VALUES ('player', $1, $2, 'open', true, now())`, [reporter.account.id, target]);
    await ins(t1.account.id);
    await ins(t1.account.id);            // same (reporter, target) pair twice
    await trust.refreshAll();
    assert.deepEqual(trust.backlog(), { open: 1, over: false }, 'one reporter cannot push the valve with one pair');
    await ins(t2.account.id);            // a second distinct pair
    await trust.refreshAll();
    assert.deepEqual(trust.backlog(), { open: 2, over: true });

    // 96 h + 8 000 s passes level 2 normally, but not the DOUBLED 144 h + 14 400 s (never reached level 2)
    const slow = await joinAs(s, 'ChamLen', { ageH: 96, playS: 8000 });
    await chatModeEvent(slow.c);
    assert.equal(levelOf(s, slow), 1);
    assert.equal(sessionOf(s, slow).trust.caps.freeSay, false);
    assert.equal(sessionOf(s, slow).trust.say.reason, CHAT_MODE_REASON.BACKLOG);

    // 25 h + 3 700 s passes level 1 but NOT the doubled first-free-text thresholds (48 h + 7 200 s)
    const known = await joinAs(s, 'NguoiQuen', { ageH: 25, playS: 3700 });
    await chatModeEvent(known.c);
    assert.equal(levelOf(s, known), 1);
    assert.equal(sessionOf(s, known).trust.caps.freeBench, false, 'bench free text held back while the queue is over');

    // an account that already reached level 2 keeps it (no taking rights away from veterans)
    const vet = await accountWith(s, 'LaoLan', { ageH: 96, playS: 8000 });
    await s.app.db.query(`UPDATE accounts SET trust_l2_at = now() - interval '1 day' WHERE id = $1`, [vet.account.id]);
    const pv = await connectPlayer(s, 'LaoLan', { auth: vet });
    await chatModeEvent(pv.c);
    assert.equal(levelOf(s, pv), 2);
  } finally { await s.app.stop(); }
});

test('the first-reached columns (trust_l1_at / trust_l2_at / trust_free_at) are written once', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const A = await joinAs(s, 'MucMot', { ageH: 25, playS: 3700 });
    await chatModeEvent(A.c);
    const r1 = await waitRow(s, A.account.id, (r) => r.trust_l1_at != null);
    assert.ok(r1.trust_l1_at, 'level 1 stamp');
    assert.equal(r1.trust_l2_at, null);
    assert.ok(r1.trust_free_at, 'the bench chat right (level 1 + 16+) stamps trust_free_at');

    const B = await joinAs(s, 'MucHai', { ageH: 96, playS: 8000 });
    await chatModeEvent(B.c);
    const r2 = await waitRow(s, B.account.id, (r) => r.trust_l2_at != null && r.trust_free_at != null);
    assert.ok(r2.trust_l1_at && r2.trust_l2_at && r2.trust_free_at, 'level 2 stamps all three');
  } finally { await s.app.stop(); }
});

test('a band lowered mid-session sends EVENT TRUST without READ_FREE (no chat line needed)', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const A = await joinAs(s, 'HaNhom', { ageH: 96, playS: 8000 });
    await chatModeEvent(A.c);
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    const t1 = await trustEvent(A.c);
    assert.equal(t1.args[0], 2);
    assert.ok(t1.args[6] & TRUST_CAP_BIT.READ_FREE);

    const r = await post(s, '/v1/account/age', { accessToken: A.tokens.accessToken, ageBand: '14-15' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const t2 = await trustEvent(A.c);
    assert.equal(t2.args[0], 1, 'level 1 rights stay, level 2 is gone');
    assert.equal(t2.args[6] & TRUST_CAP_BIT.READ_FREE, 0, 'READ_FREE dropped at once');
    assert.deepEqual((await chatModeEvent(A.c)).args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.AGE, 0]);
  } finally { await s.app.stop(); }
});

test('reporter_trusted = level ≥ 1 AND trust_l1_at held for seven days', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const chat = s.app.get('chat');
    const target = await guest(s, 'BiBaoCao');
    const mk = async (nick, heldDays) => {
      const g = await guest(s, nick);
      await s.app.db.query(
        `UPDATE accounts SET created_at = now() - interval '10 days', play_seconds = 10000,
                trust_l1_at = now() - make_interval(days => $2) WHERE id = $1`, [g.account.id, heldDays]);
      const p = await connectPlayer(s, nick, { auth: g });
      await chatModeEvent(p.c);
      return { g, p, sess: sessionOf(s, { account: g.account }) };
    };
    const old = await mk('BaoLau', 8);
    const fresh = await mk('BaoMoi', 2);
    assert.equal((await chat.report(old.sess, target.account.id, 1, 0)).ok, true);
    assert.equal((await chat.report(fresh.sess, target.account.id, 1, 0)).ok, true);
    const rows = (await s.app.db.query(
      'SELECT reporter_id, reporter_trusted FROM reports WHERE target_id = $1 ORDER BY id', [target.account.id])).rows;
    assert.equal(rows.length, 2);
    assert.equal(rows.find((r) => r.reporter_id === old.g.account.id).reporter_trusted, true, 'held level 1 for 8 days');
    assert.equal(rows.find((r) => r.reporter_id === fresh.g.account.id).reporter_trusted, false, 'only 2 days at level 1');
  } finally { await s.app.stop(); }
});

test('trust_cap holds the level down and the trust:cap bus re-reads the row at once', async () => {
  const s = await bootCore(REAL_TRUST);
  try {
    const A = await joinAs(s, 'TranMuc', { ageH: 96, playS: 8000 });
    await chatModeEvent(A.c);
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await trustEvent(A.c)).args[0], 2);
    await s.app.db.query('UPDATE accounts SET trust_cap = 1 WHERE id = $1', [A.account.id]);
    s.app.bus.emit('trust:cap', { accountId: A.account.id });
    const tr = await trustEvent(A.c);
    assert.equal(tr.args[0], 1, 'the owner cap holds the computed level 2 down to 1');
    assert.equal(tr.args[1], -1, 'no target is shown above the owner cap');
    assert.equal(tr.args[5], CHAT_MODE_REASON.OWNER_CAP);
  } finally { await s.app.stop(); }
});

test('per-feature switches: switch() reads the live value, setSwitch() writes admin_audit', async () => {
  const s = await bootCore();
  try {
    const trust = s.app.get('trust');
    assert.equal(trust.switch('tea'), true);
    assert.equal(trust.switch('khong_ton_tai'), false, 'an unknown switch is always off');
    assert.equal(await trust.setSwitch('tea', false, 'owner'), true);
    assert.equal(trust.switch('tea'), false);
    const row = await s.app.db.one(`SELECT actor, action, target, detail FROM admin_audit
      WHERE action = 'trust_switch' ORDER BY id DESC LIMIT 1`);
    assert.equal(row.actor, 'owner');
    assert.equal(row.target, 'tea');
    assert.deepEqual(row.detail, { on: false });
    assert.equal(await trust.setSwitch('khong_ton_tai', true, 'owner'), false);
  } finally { await s.app.stop(); }
});
