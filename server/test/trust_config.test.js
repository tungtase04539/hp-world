// D1-6a — nền thang tin cậy: cấu hình §2.6, migration 050 §2.5, lưu trữ (loadPlayer / flushRows) và trạng thái
// phiên đóng khi thiếu dữ liệu (fail closed). Không tin tuổi/giờ do client gửi: mọi số đọc từ dòng CSDL + đồng hồ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, generateSecrets } from '../src/config.js';
import { trustFor } from '../../js/shared/trust.js';
import { CHAT_MODE } from '../../js/shared/protocol.js';
import { bootCore, guest } from './core_util.mjs';
import { loadPlayer, flushRows } from '../src/game/persist.js';
import { createSessions } from '../src/game/session.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';

const dev = (overrides = {}) => loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test', ...overrides } });
const prodEnv = () => ({ NODE_ENV: 'production', ...generateSecrets() });

test('config §2.6: TRUST_* and SOCIAL_* defaults, frozen config shape', () => {
  const cfg = dev();
  assert.deepEqual(cfg.trust, {
    l1: { ageS: 86400, playS: 3600, cleanDays: 7 },
    l2: { ageS: 259200, playS: 7200, cleanDays: 14, reportDays: 30 },
    inactiveDays: 60, backlogOpenMax: 150, backlogFactor: 2, refreshS: 60, idleS: 120,
  });
  assert.deepEqual(cfg.social, {
    teaRadiusM: 6, teaGapS: 20, teaPerDay: 20, teaTtlS: 60, teaDeclineCooldownH: 24, friendsMax: 200,
    codeTtlS: 600, codePerDay: 5, codeFailsPerH: 5, codeMinorFriendsMax: 5, benchRadiusM: 3,
    meetExactTtlS: 7200, meetAreaTtlS: 604800, meetPerDay: 10, reportPlayerPerH: 10,
  });
  assert.deepEqual(cfg.socialSwitches, { tea: true, codes: true, dm: true, benchChat: true, meetLinks: true });
  // the Đợt 0 safety block is untouched (its keys are the aliases, not replacements)
  assert.equal(cfg.safety.chatFreeText, true);
  assert.equal(Object.isFrozen(cfg.trust.l1), true);
});

test('config §2.6: every numeric key enforces its bounds (dev/test bounds)', () => {
  // [env key, lowest accepted, highest accepted] — the dev/test bounds for TRUST_REFRESH_S and SOCIAL_TEA_GAP_S.
  const bounds = [
    ['TRUST_L1_MIN_ACCOUNT_AGE_H', 0, 720], ['TRUST_L1_MIN_PLAY_S', 0, 864000], ['TRUST_L1_CLEAN_DAYS', 0, 90],
    ['TRUST_L2_MIN_ACCOUNT_AGE_H', 0, 2160], ['TRUST_L2_MIN_PLAY_S', 0, 864000], ['TRUST_L2_CLEAN_DAYS', 0, 180],
    ['TRUST_L2_REPORT_DAYS', 0, 365], ['TRUST_INACTIVE_DAYS', 7, 3650], ['TRUST_BACKLOG_OPEN_MAX', 1, 100000],
    ['TRUST_BACKLOG_FACTOR', 1, 10], ['TRUST_REFRESH_S', 1, 600], ['TRUST_IDLE_S', 30, 900],
    ['REPORT_PLAYER_PER_H', 1, 100],
    ['SOCIAL_TEA_RADIUS_M', 2, 20], ['SOCIAL_TEA_GAP_S', 0, 600], ['SOCIAL_TEA_PER_DAY', 1, 200],
    ['SOCIAL_TEA_TTL_S', 10, 600], ['SOCIAL_TEA_DECLINE_COOLDOWN_H', 0, 720], ['SOCIAL_FRIENDS_MAX', 1, 1000],
    ['SOCIAL_CODE_TTL_S', 60, 3600], ['SOCIAL_CODE_PER_DAY', 1, 50], ['SOCIAL_CODE_FAILS_PER_H', 1, 50],
    ['SOCIAL_CODE_MINOR_FRIENDS_MAX', 0, 50], ['SOCIAL_BENCH_RADIUS_M', 1, 10],
    ['MEET_EXACT_TTL_S', 600, 86400], ['MEET_AREA_TTL_S', 3600, 2592000], ['MEET_CREATE_PER_DAY', 1, 100],
  ];
  for (const [key, lo, hi] of bounds) {
    assert.throws(() => dev({ [key]: String(hi + 1) }), new RegExp(key), `${key} above ${hi}`);
    if (lo > 0) assert.throws(() => dev({ [key]: String(lo - 1) }), new RegExp(key), `${key} below ${lo}`);
    assert.doesNotThrow(() => dev({ [key]: String(lo) }), `${key}=${lo} is accepted`);
    assert.doesNotThrow(() => dev({ [key]: String(hi) }), `${key}=${hi} is accepted`);
  }
  // non-boolean switches refuse junk (no "silently true")
  assert.throws(() => dev({ SOCIAL_TEA: 'bật' }), /SOCIAL_TEA/);
  assert.throws(() => dev({ MEET_LINKS: 'maybe' }), /MEET_LINKS/);
});

test('config §2.6: production uses the strict bounds for refresh period and tea gap', () => {
  const env = prodEnv();
  assert.throws(() => loadConfig({ env: { ...env, TRUST_REFRESH_S: '9' }, envFile: null }), /TRUST_REFRESH_S/);
  assert.throws(() => loadConfig({ env: { ...env, SOCIAL_TEA_GAP_S: '4' }, envFile: null }), /SOCIAL_TEA_GAP_S/);
  const ok = loadConfig({ env: { ...env, TRUST_REFRESH_S: '10', SOCIAL_TEA_GAP_S: '5' }, envFile: null });
  assert.equal(ok.trust.refreshS, 10);
  assert.equal(ok.social.teaGapS, 5);
});

test('config §2.6: Đợt 0 CHAT_FREE_* aliases — level 1 takes them, level 2 only tightens in production', () => {
  // dev/test: bootCore()'s CHAT_FREE_* = 0 must still grant level 2 at once (older chat tests keep their meaning)
  const aliased = dev({ CHAT_FREE_MIN_PLAY_S: '0', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0', CHAT_FREE_CLEAN_DAYS: '0' });
  assert.deepEqual(aliased.trust.l1, { ageS: 0, playS: 0, cleanDays: 0 });
  assert.deepEqual(aliased.trust.l2, { ageS: 0, playS: 0, cleanDays: 0, reportDays: 30 });

  // an explicit TRUST_L2_* always wins over the alias
  const explicit = dev({ CHAT_FREE_MIN_PLAY_S: '0', TRUST_L2_MIN_PLAY_S: '1234' });
  assert.equal(explicit.trust.l2.playS, 1234);
  assert.equal(explicit.trust.l1.playS, 0, 'level 1 still follows the alias');

  // production: an alias may only tighten level 2, never loosen it
  const prod = loadConfig({
    env: { ...prodEnv(), CHAT_FREE_MIN_PLAY_S: '0', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0', CHAT_FREE_CLEAN_DAYS: '0' },
    envFile: null,
  });
  assert.deepEqual(prod.trust.l1, { ageS: 0, playS: 0, cleanDays: 0 }, 'level 1 follows the alias in production too');
  assert.deepEqual(prod.trust.l2, { ageS: 72 * 3600, playS: 7200, cleanDays: 14, reportDays: 30 });
  // a stricter alias is kept (max(alias, default))
  const strict = loadConfig({ env: { ...prodEnv(), CHAT_FREE_MIN_PLAY_S: '9999' }, envFile: null });
  assert.equal(strict.trust.l1.playS, 9999);
  assert.equal(strict.trust.l2.playS, 9999);

  // using an alias prints exactly one startup warning; a clean config prints none
  const lines = [];
  const oldWarn = console.warn;
  console.warn = (...a) => lines.push(a.join(' '));
  try {
    dev({ CHAT_FREE_MIN_PLAY_S: '0' });
    const afterAlias = lines.length;
    dev();
    assert.equal(afterAlias, 1, `alias printed ${afterAlias} warnings`);
    assert.match(lines[0], /CHAT_FREE_\* là bí danh Đợt 0 của TRUST_L1_\*/);
    assert.equal(lines.length, 1, 'a config without aliases must not warn');
  } finally { console.warn = oldWarn; }
});

test('trustFor(config.trust): dev/test alias 0 reaches level 2 at once; production stays at level 1', () => {
  const now = Date.parse('2026-10-22T12:00:00Z');
  const p = { band: '18+', accountCreatedMs: now, playSeconds: 0, freeTextEnabled: true };
  const fast = dev({ CHAT_FREE_MIN_PLAY_S: '0', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0' });
  assert.equal(trustFor(p, now, fast.trust).level, 2, 'old chat tests keep free text');
  const prod = loadConfig({
    env: { ...prodEnv(), CHAT_FREE_MIN_PLAY_S: '0', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0' }, envFile: null,
  });
  assert.equal(trustFor(p, now, prod.trust).level, 1, 'production must not be lowered by an Đợt 0 alias');
});

test('migration 050: trust columns exist with fail-closed defaults and the trust_cap CHECK', async () => {
  const s = await bootCore();
  try {
    const acc = await s.app.db.one(`INSERT INTO accounts (kind, age_band, age_set_at) VALUES ('guest', '18+', now()) RETURNING id`);
    const row = await s.app.db.one(
      `SELECT trust_since, trust_cap, trust_l1_at, trust_l2_at, trust_free_at, idle_seconds, last_play_at
         FROM accounts WHERE id = $1`, [acc.id]);
    assert.equal(row.trust_since, null);
    assert.equal(row.trust_cap, null);
    assert.equal(row.trust_l1_at, null);
    assert.equal(row.trust_l2_at, null);
    assert.equal(row.trust_free_at, null);
    assert.equal(Number(row.idle_seconds), 0, 'idle_seconds defaults to 0 and is NOT NULL');
    assert.equal(row.last_play_at, null);
    await s.app.db.query(`UPDATE accounts SET trust_cap = 2 WHERE id = $1`, [acc.id]);
    await assert.rejects(s.app.db.query(`UPDATE accounts SET trust_cap = 3 WHERE id = $1`, [acc.id]), /trust_cap/i);
    await assert.rejects(s.app.db.query(`UPDATE accounts SET idle_seconds = -1 WHERE id = $1`, [acc.id]), /idle_seconds/i);
  } finally { await s.app.stop(); }
});

test('persist.loadPlayer returns the Đợt 1 columns (mức đọc từ CSDL, không từ vé)', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'TrustCols');
    const p = await loadPlayer(s.app.db, g.account.id);
    assert.equal(p.account.trust_since, null);
    assert.equal(p.account.trust_cap, null);
    assert.equal(p.account.trust_l1_at, null);
    assert.equal(p.account.trust_l2_at, null);
    assert.equal(p.account.trust_free_at, null);
    assert.equal(p.account.idle_seconds, 0);
    assert.equal(p.account.last_play_at, null);
    assert.ok(p.account.last_seen, 'guest creation stamps last_seen');
    // after a play-session flush the played row carries last_play_at; refresh/recover only touch last_seen
    await flushRows(s.app.db, [{ accountId: g.account.id, play: 3, idle: 1 }]);
    const p2 = await loadPlayer(s.app.db, g.account.id);
    assert.ok(p2.account.last_play_at, 'a play flush stamps last_play_at');
    assert.equal(p2.account.idle_seconds, 1);
  } finally { await s.app.stop(); }
});

test('persist.flushRows adds idle_seconds in the SAME statement as play_seconds', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'IdleWrite');
    await s.app.db.query(`UPDATE accounts SET last_play_at = NULL, idle_seconds = 0 WHERE id = $1`, [g.account.id]);
    await flushRows(s.app.db, [{ accountId: g.account.id, play: 5, idle: 3 }]);
    let a = await s.app.db.one('SELECT play_seconds, idle_seconds, last_play_at FROM accounts WHERE id = $1', [g.account.id]);
    assert.equal(Number(a.play_seconds), 5);
    assert.equal(Number(a.idle_seconds), 3);
    assert.ok(a.last_play_at, 'last_play_at written by the play flush');
    // a row whose idle seconds are whole but whose play seconds round to 0 still counts the idle time
    await flushRows(s.app.db, [{ accountId: g.account.id, play: 0, idle: 2 }]);
    a = await s.app.db.one('SELECT play_seconds, idle_seconds FROM accounts WHERE id = $1', [g.account.id]);
    assert.equal(Number(a.play_seconds), 5);
    assert.equal(Number(a.idle_seconds), 5);
    const daily = await s.app.db.one('SELECT seconds FROM playtime_daily WHERE account_id = $1', [g.account.id]);
    assert.equal(Number(daily.seconds), 5, 'playtime_daily never receives idle seconds');
  } finally { await s.app.stop(); }
});

test('session: trust fails closed (level 0, caps 0) and idle seconds count per §0.1', async () => {
  const writes = [];
  const db = {
    async tx(fn) {
      const qs = [];
      await fn({ query: async (sql, params) => { qs.push({ sql, params }); } });
      writes.push(qs);
    },
  };
  const metrics = createMetrics({ processMetrics: false });
  const bus = { emit() {}, on() {} };
  let T = 1_000_000;
  const mgr = createSessions({ log: nullLogger, metrics, bus, db, now: () => T, idleS: 30 });
  try {
    const s = mgr.create('acc-idle');
    // a session that never went through admit() must show nothing: level 0, only the social baseline
    assert.equal(s.trust.level, 0);
    assert.equal(s.caps, 0);
    assert.equal(s.lastActiveMs, T);
    assert.equal(s.trust.say.mode, CHAT_MODE.PRESET);
    assert.equal(s.trust.next, null);
    assert.deepEqual(
      { emote: s.trust.caps.emote, presetSay: s.trust.caps.presetSay, roleplay: s.trust.caps.roleplay },
      { emote: true, presetSay: true, roleplay: true });
    for (const k of ['teaReceive', 'friendCode', 'teaInvite', 'dm', 'readFree', 'freeBench', 'freeSay', 'freeDm', 'exactShare']) {
      assert.equal(s.trust.caps[k], false, `caps.${k} must be false before admit`);
    }

    mgr.activate(s);
    // 40 s with no move/ACTION/CHAT and idleS = 30 → all 40 s are idle
    T += 40_000; mgr.sweep(40);
    assert.ok(Math.abs(s.idleAcc - 40) < 1e-9, `idleAcc ${s.idleAcc}`);
    // an accepted action resets the window: the next 10 s are active
    s.lastActiveMs = T;
    T += 10_000; mgr.sweep(10);
    assert.ok(Math.abs(s.idleAcc - 40) < 1e-9, `idleAcc after activity ${s.idleAcc}`);
    // then the window lapses again
    T += 31_000; mgr.sweep(31);
    assert.ok(Math.abs(s.idleAcc - 71) < 1e-9, `idleAcc after lapse ${s.idleAcc}`);
    assert.equal(s.playAcc, 81, 'play seconds still count every active second');

    await mgr.flush();
    const accStmt = writes.flat().find((q) => /UPDATE\s+accounts/i.test(q.sql));
    assert.ok(accStmt, 'the accounts UPDATE was written');
    assert.match(accStmt.sql, /idle_seconds\s*=\s*a\.idle_seconds\s*\+\s*v\.i/);
    assert.match(accStmt.sql, /last_play_at\s*=\s*now\(\)/);
    const row = JSON.parse(accStmt.params[0])[0];
    assert.deepEqual(row, { id: 'acc-idle', s: 81, i: 71 });
  } finally { await mgr.flushing; mgr.stopped = true; }
});
