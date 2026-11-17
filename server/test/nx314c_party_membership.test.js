import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createRouter } from '../src/http/router.js';
import { register as registerPlatform } from '../src/api/platform.js';
import { register as registerPartyChat } from '../src/api/platform_party_chat.js';
import { analyzeChat } from '../../js/shared/textfilter.js';

const PATH = '/v1/platform/party/chat';
const SENDER = '11111111-1111-4111-8111-111111111111';
const OLD = '22222222-2222-4222-8222-222222222222';
const NEW = '33333333-3333-4333-8333-333333333333';
const TEXT = 'Chào cả nhóm';
const FLAG_TEXT = 'bạn bao nhiêu tuổi';
const sqlText = sql => sql.replace(/\s+/g, ' ').trim();
const preliminaryMember = sql => sqlText(sql) === 'SELECT party_id FROM game.party_member WHERE account_id=$1';

function barrier() {
  const entered = Promise.withResolvers(), released = Promise.withResolvers();
  return { entered: entered.promise, release: released.resolve,
    async wait() { entered.resolve(); await released.promise; } };
}

// Pause before the underlying transaction starts, so real leave can commit on
// PGlite's single connection. These barriers do not prove PostgreSQL deadlock freedom.
function instrument(raw) {
  const trace = { transactions: [], globalsInTx: [], preliminaryReads: [], hold: null, inside: false };
  const db = {};
  for (const method of ['one', 'query', 'exec']) db[method] = async (sql, params) => {
    if (trace.inside) trace.globalsInTx.push({ method, sql });
    assert.equal(trace.inside, false, 'no global DB call inside a q transaction');
    const result = await raw[method](sql, params);
    if (preliminaryMember(sql)) trace.preliminaryReads.push(result?.party_id ?? null);
    return result;
  };
  db.tx = async fn => {
    assert.equal(trace.inside, false, 'no nested transaction');
    const hold = trace.hold;
    trace.hold = null;
    const queries = [];
    trace.transactions.push(queries);
    if (hold) {
      assert.ok(trace.preliminaryReads.length, 'barrier follows the preliminary member read');
      await hold.wait();
    }
    return raw.tx(async rawQ => {
      trace.inside = true;
      const q = Object.fromEntries(['one', 'query', 'exec'].map(method => [method, (sql, params) => {
        queries.push({ method, sql: sqlText(sql), params });
        return rawQ[method](sql, params);
      }]));
      try { return await fn(q); }
      finally { trace.inside = false; }
    });
  };
  return { db, trace };
}

async function mount(raw, state, sender = SENDER) {
  const { db, trace } = instrument(raw), http = createRouter(), bus = new EventEmitter();
  const alerts = [], services = new Map();
  bus.on('alert', alert => alerts.push(alert));
  services.set('auth', { verifyAccess: async token => token === sender ? { sub: sender } : null });
  services.set('social', { sessionOf: id => id === sender && !state.offline ? { accountId: id } : null });
  services.set('chat', {
    isBanned: () => state.banned === true,
    sanctionOf: () => ({ mute: 0, ban: 0, shadow: 0, ...state.sanction }),
  });
  services.set('playtime', { blocked: async () => ({ blocked: state.overBudget === true, retryAfterS: 60 }) });
  const app = { db, http, bus, config: { demo: { public: false } },
    has: name => services.has(name), get: name => services.get(name),
    provide: (name, value) => services.set(name, value),
    timers: { every() { assert.fail('no background timer should start in this harness'); } },
  };
  await registerPlatform(app);
  let handler;
  const post = http.post;
  http.post = (path, fn, options) => {
    if (path === PATH) { assert.equal(handler, undefined); handler = fn; }
    return post(path, fn, options);
  };
  await registerPartyChat(app);
  assert.equal(typeof handler, 'function', 'execute the actual registered POST handler');
  const request = text => ({ headers: { authorization: 'Bearer ' + sender }, json: { text } });
  return { app, trace, state, sender, alerts,
    post: (text = TEXT) => handler(request(text)),
    async httpPost(text = TEXT) {
      let reply;
      const response = { sent: false, aborted: false,
        send(status, headers, body) { this.sent = true; reply = { status, body: JSON.parse(body) }; } };
      await http.handle({ method: 'POST', path: PATH, ip: '127.0.0.1',
        headers: { ...request(text).headers, 'content-type': 'application/json' },
        body: async () => Buffer.from(JSON.stringify({ text })),
      }, response);
      return reply;
    },
  };
}

async function fake(overrides = {}) {
  const state = { status: 'active', age: '18+', identity: true, party: OLD, oldParty: true, ...overrides };
  const rows = [];
  const globalOne = async sql => {
    sql = sqlText(sql);
    if (sql.startsWith('SELECT revision,value FROM game.platform_config')) return null;
    if (sql === 'SELECT status FROM accounts WHERE id=$1') return state.missingAccount ? null : { status: state.status };
    if (sql === 'SELECT status,age_band FROM accounts WHERE id=$1') return state.missingAccount ? null : { status: state.status, age_band: state.age };
    if (preliminaryMember(sql)) return state.party ? { party_id: state.party } : null;
    if (sql.startsWith('SELECT age_band FROM accounts')) return state.status === 'active' ? { age_band: state.age } : null;
    if (sql.startsWith('SELECT 1 FROM identities')) return state.identity ? { '?column?': 1 } : null;
    if (sql.startsWith('SELECT 1 FROM game.party_member m JOIN social_blocks')) return state.blocked ? { '?column?': 1 } : null;
    assert.fail('unexpected global SQL: ' + sql);
  };
  const txOne = async (sql, params) => {
    sql = sqlText(sql);
    if (sql.startsWith('SELECT id FROM accounts')) return !state.missingAccount && state.status === 'active' ? { id: SENDER } : null;
    if (sql.startsWith('SELECT id FROM game.party WHERE')) return state.oldParty ? { id: OLD } : null;
    if (sql.startsWith('SELECT party_id FROM game.party_member')) return state.party ? { party_id: state.party } : null;
    if (sql.startsWith('INSERT INTO game.party_chat')) {
      const row = { id: rows.length + 1, created_at: new Date(0),
        party_id: params[0], account_id: params[1], text: params[2], flagged: params[3] };
      rows.push(row);
      return row;
    }
    assert.fail('unexpected transaction SQL: ' + sql);
  };
  const unexpected = async sql => assert.fail('unexpected SQL method: ' + sql);
  const raw = { one: globalOne, query: unexpected, exec: unexpected,
    tx: fn => fn({ one: txOne, query: unexpected, exec: unexpected }) };
  return { ...await mount(raw, state), rows };
}

function noInsert(f, transaction = 0) {
  assert.equal(f.rows.length, 0, 'denial inserts no party_chat row');
  assert.equal(f.alerts.length, 0, 'denial emits no alert');
  assert.ok(!(f.trace.transactions[transaction] || []).some(q => /^INSERT /i.test(q.sql)), 'no INSERT attempt on denial');
  assert.deepEqual(f.trace.globalsInTx, [], 'all transaction reads use q');
}

function writeOrder(f, transaction = 0, party = OLD) {
  const queries = f.trace.transactions[transaction];
  assert.equal(queries.length, 4, 'account -> old party -> sender membership -> INSERT');
  assert.match(queries[0].sql, /^SELECT id FROM accounts WHERE id=\$1 AND status='active' FOR NO KEY UPDATE$/);
  assert.deepEqual(queries[0].params, [f.sender]);
  assert.match(queries[1].sql, /^SELECT id FROM game\.party WHERE id=\$1 FOR UPDATE$/);
  assert.deepEqual(queries[1].params, [party]);
  assert.match(queries[2].sql, /^SELECT party_id FROM game\.party_member WHERE account_id=\$1 FOR UPDATE$/);
  assert.deepEqual(queries[2].params, [f.sender]);
  assert.match(queries[3].sql, /^INSERT INTO game\.party_chat\(party_id,account_id,text,flagged\)/);
  assert.deepEqual(queries[3].params.slice(0, 2), [party, f.sender]);
  assert.deepEqual(f.trace.globalsInTx, []);
}

async function atEntry(f, mutate, check, text = TEXT) {
  const hold = barrier();
  f.trace.hold = hold;
  const pending = f.post(text);
  pending.catch(() => {});
  try {
    await Promise.race([hold.entered, pending.then(
      () => assert.fail('message completed before transaction barrier'), error => { throw error; })]);
    assert.equal(f.trace.preliminaryReads.at(-1), f.party || OLD, 'preliminary member read returned the old party');
    await mutate();
    hold.release();
    await check(pending);
  } finally {
    hold.release();
    await pending.catch(() => {});
  }
}

const rejects = (pending, code, status = 403) => assert.rejects(pending, { status, code });

test('NX314c primary BASE-red: membership removed at tx entry rejects 403 no_party', { timeout: 10000 }, async () => {
  const f = await fake();
  await atEntry(f, () => { f.state.party = null; }, pending => rejects(pending, 'no_party'));
  noInsert(f);
  assert.equal(f.state.oldParty, true, 'old party survives with another member');
});

for (const [name, mutate, steps] of [
  ['missing old party', state => { state.oldParty = false; state.party = null; }, 2],
  ['missing sender membership', state => { state.party = null; }, 3],
  ['switched sender membership', state => { state.party = NEW; }, 3],
]) test('NX314c fake q denial: ' + name, { timeout: 10000 }, async () => {
  const f = await fake();
  await atEntry(f, () => mutate(f.state), pending => rejects(pending, 'no_party'));
  noInsert(f);
  assert.equal(f.trace.transactions[0].length, steps, 'stop before INSERT and unnecessary later locks');
  assert.match(f.trace.transactions[0][0].sql, /status='active' FOR NO KEY UPDATE$/);
  assert.match(f.trace.transactions[0][1].sql, /FROM game\.party WHERE id=\$1 FOR UPDATE$/);
  assert.deepEqual(f.trace.transactions[0][1].params, [OLD], 'lock the old party, never retarget a send');
  if (steps === 3) {
    assert.match(f.trace.transactions[0][2].sql, /FROM game\.party_member WHERE account_id=\$1 FOR UPDATE$/);
    assert.deepEqual(f.trace.transactions[0][2].params, [SENDER]);
  }
});

test('NX314c fake q success locks account NO KEY UPDATE -> party UPDATE -> membership UPDATE -> INSERT', async () => {
  const f = await fake();
  const reply = await f.post();
  assert.equal(reply.id, 1);
  writeOrder(f);
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows[0].party_id, OLD);
  assert.equal(f.rows[0].account_id, SENDER);
  assert.equal(f.rows[0].text, TEXT);
  assert.equal(f.rows[0].flagged, false);
  assert.deepEqual(f.alerts, []);
});

for (const [name, mutate] of [
  ['inactive', state => { state.status = 'banned'; }],
  ['deleted', state => { state.status = 'deleted'; }],
  ['missing', state => { state.missingAccount = true; }],
]) test('NX314c tx retains active-account predicate: ' + name, { timeout: 10000 }, async () => {
  const f = await fake();
  await atEntry(f, () => mutate(f.state), pending => rejects(pending, 'account_deleted'));
  noInsert(f);
  assert.equal(f.trace.transactions[0].length, 1, 'reject before party/member locks');
  assert.match(f.trace.transactions[0][0].sql, /status='active' FOR NO KEY UPDATE$/);
});

test('NX314c flag race emits no alert; unchanged flag control inserts and alerts once', { timeout: 10000 }, async () => {
  const filtered = analyzeChat(FLAG_TEXT);
  assert.equal(filtered.ok, true);
  assert.equal(filtered.action, 'flag', 'exercise the real alert-producing analysis');
  const denied = await fake();
  await atEntry(denied, () => { denied.state.party = null; }, pending => rejects(pending, 'no_party'), FLAG_TEXT);
  noInsert(denied);
  const accepted = await fake();
  await accepted.post(FLAG_TEXT);
  assert.equal(accepted.rows.length, 1);
  assert.equal(accepted.rows[0].flagged, true);
  assert.equal(accepted.rows[0].text, filtered.text);
  assert.deepEqual(accepted.alerts, [{ kind: 'party_chat', text: 'Một tin nhắn nhóm cần quản trị xem lại.' }]);
});

test('NX314c eligible unchanged member succeeds once and 1500ms pacing stays exact', async t => {
  let now = 2000000000000;
  t.mock.method(Date, 'now', () => now);
  const f = await fake({ age: '16-17' });
  assert.equal((await f.httpPost()).status, 200);
  assert.equal(f.rows.length, 1);
  now += 1499;
  assert.deepEqual(await f.httpPost(), { status: 429, body: { error: 'rate_limited' } });
  assert.equal(f.rows.length, 1, 'rejected repeat does not insert again');
  assert.equal(f.trace.transactions.length, 1);
  now++;
  assert.equal((await f.httpPost()).status, 200, 'exactly 1500ms permits the next send');
  assert.equal(f.rows.length, 2);
  assert.deepEqual(f.alerts, []);
});

for (const [name, options, code, status = 403, text = TEXT] of [
  ['no party', { party: null }, 'no_party'],
  ['age 12-13', { age: '12-13' }, 'google_required'],
  ['age 14-15', { age: '14-15' }, 'google_required'],
  ['age under 12 actor gate', { age: 'u12' }, 'age_blocked'],
  ['unverified identity', { identity: false }, 'google_required'],
  ['offline session', { offline: true }, 'not_online'],
  ['inactive account', { status: 'banned' }, 'unauthorized', 401],
  ['deleted account', { status: 'deleted' }, 'unauthorized', 401],
  ['missing account', { missingAccount: true }, 'unauthorized', 401],
  ['timed ban actor gate', { banned: true }, 'banned'],
  ['minor over budget actor gate', { age: '16-17', overBudget: true }, 'playtime_over'],
  ['blocked peer', { blocked: true }, 'blocked'],
  ['muted', { sanction: { mute: 1 } }, 'chat_muted'],
  ['sanction ban', { sanction: { ban: 1 } }, 'chat_muted'],
  ['shadow sanction', { sanction: { shadow: 1 } }, 'chat_muted'],
  ['non-string text', {}, 'bad_chat', 400, 314],
  ['oversized text', {}, 'bad_chat', 400, 'a'.repeat(301)],
  ['real filter blocked text', {}, 'chat_filtered', 400, ''],
]) test('NX314c existing gate denies before tx: ' + name, async () => {
  const f = await fake(options);
  const reply = await f.httpPost(text);
  assert.equal(reply.status, status);
  assert.equal(reply.body.error, code);
  assert.equal(f.trace.transactions.length, 0, 'existing gate runs before transaction');
  noInsert(f);
});

async function pgliteFixture(db, { solo = false, peerLeader = false } = {}) {
  const sender = randomUUID(), peer = randomUUID();
  for (const id of [sender, peer]) {
    await db.query("INSERT INTO accounts(id,age_band) VALUES($1,'18+')", [id]);
    await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)", [id, id]);
  }
  const party = (await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [peerLeader ? peer : sender])).id;
  await db.query("INSERT INTO game.party_member(account_id,party_id,joined_at) VALUES($1,$2,'2026-01-01T00:00:00Z')", [sender, party]);
  if (!solo) await db.query("INSERT INTO game.party_member(account_id,party_id,joined_at) VALUES($1,$2,'2026-01-02T00:00:00Z')", [peer, party]);
  return { ...await mount(db, {}, sender), party, peer };
}

async function noPgliteInsert(db, f) {
  assert.equal((await db.one('SELECT count(*)::int AS n FROM game.party_chat WHERE account_id=$1', [f.sender])).n, 0);
  assert.equal(f.alerts.length, 0, 'no alert even for real flag text');
  assert.ok(!f.trace.transactions[0].some(q => /^INSERT /i.test(q.sql)), 'message transaction never attempts INSERT');
  assert.deepEqual(f.trace.globalsInTx, []);
}

test('NX314c PGlite races use actual registered POST, migrations and platform.leave', { timeout: 120000 }, async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    await t.test('actual sender leave commits first; old party survives; flag send rejects no_party', async () => {
      assert.equal(analyzeChat(FLAG_TEXT).action, 'flag');
      const f = await pgliteFixture(db);
      await atEntry(f, async () => {
        assert.deepEqual(await f.app.get('platform').leave(f.sender), { left: true });
        assert.equal(await db.one('SELECT party_id FROM game.party_member WHERE account_id=$1', [f.sender]), null);
        assert.equal((await db.one('SELECT leader_id FROM game.party WHERE id=$1', [f.party])).leader_id, f.peer);
      }, pending => rejects(pending, 'no_party'), FLAG_TEXT);
      await noPgliteInsert(db, f);
    });
    await t.test('actual sole-member leave deletes old party; send rejects no_party instead of FK error', async () => {
      const f = await pgliteFixture(db, { solo: true });
      await atEntry(f, async () => {
        assert.deepEqual(await f.app.get('platform').leave(f.sender), { left: true });
        assert.equal(await db.one('SELECT id FROM game.party WHERE id=$1', [f.party]), null);
      }, pending => rejects(pending, 'no_party'));
      await noPgliteInsert(db, f);
    });
    await t.test('actual leave then join another party cannot retarget the pending send', async () => {
      const f = await pgliteFixture(db);
      let next;
      await atEntry(f, async () => {
        await f.app.get('platform').leave(f.sender);
        next = (await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [f.sender])).id;
        await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [f.sender, next]);
        assert.notEqual(next, f.party);
        assert.equal((await db.one('SELECT party_id FROM game.party_member WHERE account_id=$1', [f.sender])).party_id, next);
        assert.equal((await db.one('SELECT leader_id FROM game.party WHERE id=$1', [f.party])).leader_id, f.peer);
      }, pending => rejects(pending, 'no_party'));
      await noPgliteInsert(db, f);
      assert.equal((await db.one('SELECT count(*)::int AS n FROM game.party_chat WHERE party_id=ANY($1::uuid[])', [[f.party, next]])).n, 0);
    });
    await t.test('actual leader leave hands leadership to posting account; unchanged membership sends once', async () => {
      const f = await pgliteFixture(db, { peerLeader: true });
      await atEntry(f, async () => {
        assert.deepEqual(await f.app.get('platform').leave(f.peer), { left: true });
        assert.equal((await db.one('SELECT leader_id FROM game.party WHERE id=$1', [f.party])).leader_id, f.sender);
      }, async pending => { assert.ok((await pending).id); }, FLAG_TEXT);
      const rows = (await db.query('SELECT party_id,account_id,text,flagged FROM game.party_chat WHERE account_id=$1', [f.sender])).rows;
      assert.deepEqual(rows, [{ party_id: f.party, account_id: f.sender, text: analyzeChat(FLAG_TEXT).text, flagged: true }]);
      assert.equal(f.alerts.length, 1);
      assert.equal(f.alerts[0].kind, 'party_chat');
      writeOrder(f, 0, f.party);
    });
    await t.test('unchanged eligible adult inserts once through the HTTP router', async () => {
      const f = await pgliteFixture(db);
      const reply = await f.httpPost();
      assert.equal(reply.status, 200);
      assert.ok(reply.body.id);
      const rows = (await db.query('SELECT party_id,account_id,text,flagged FROM game.party_chat WHERE account_id=$1', [f.sender])).rows;
      assert.deepEqual(rows, [{ party_id: f.party, account_id: f.sender, text: TEXT, flagged: false }]);
      assert.deepEqual(f.alerts, []);
    });
  } finally { await db.close(); }
});
