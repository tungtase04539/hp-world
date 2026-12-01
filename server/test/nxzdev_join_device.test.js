import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {bootTestServer, testConfig} from './helpers/client.mjs';
import {guest, connectPlayer, Client, post, sleep} from './core_util.mjs';
import {createLogger} from '../src/log.js';
import {i1Server, whenI1Ready} from '../src/game/v2/integration/server.js';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {S2C, SYS} from '../../js/shared/protocol.js';
import {SPAWNS} from '../../js/shared/spawns.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return {promise, resolve}; };
const deviceRead = sql => /^SELECT\b/i.test(sql.trim()) && /FROM refresh_tokens\b/i.test(sql) &&
  /revoked_at IS NULL/i.test(sql) && /ORDER BY created_at DESC LIMIT 1/i.test(sql);
const adminFixture = 'nxzdev-disposable-admin-fixture';
let run, jobs, sessions, originalOpen, originalOne, at;
const people = {}, reads = new Map(), controls = new Map(), frames = [], logs = [], clients = new Set();
const log = createLogger({level:'debug', stream:{write:line => { logs.push(line); }}});
const count = person => reads.get(person.auth.account.id) ?? 0;
const live = person => sessions.byAccount.get(person.auth.account.id);
const keyOf = person => jobs.mixed.authority.deviceIdOf(person.auth.account.id);
async function connected(person, ready = true) {
  const player = await connectPlayer(run, 'Khach', {auth:person.auth, ready});
  if (ready) await player.c.op(S2C.SNAPSHOT);
  return player;
}
async function until(predicate) {
  const deadline = Date.now() + 3000;
  while (!predicate() && Date.now() < deadline) await sleep(10);
  assert.ok(predicate(), 'session lifecycle completed');
}
async function route(person, path, body) {
  const result = await post(run, path, body, {authorization:'Bearer ' + person.auth.accessToken});
  assert.equal(result.status, 200, path + ': ' + (result.body?.error ?? 'response'));
  return result.body.state;
}
function privateBytes(bytes) {
  for (const person of Object.values(people)) {
    assert.ok(!bytes.includes(Buffer.from(person.raw)), 'raw device must stay private');
    assert.ok(!bytes.includes(Buffer.from(person.key)), 'session device key must stay private');
  }
}

before(async () => {
  run = await bootTestServer({}, {log, config:{...testConfig({INVITE_REQUIRED:'false', ADMIN_TOKEN:adminFixture}), v2:{enabled:true}}});
  await whenI1Ready(run.app);
  jobs = await i1Server(run.app).jobs();
  sessions = run.app.get('sessions');
  // Legal ranks, party, saved spawn and an open, non-storm job window are
  // fixture inputs, prepared before the test body; all authorities stay real.
  at = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
  for (let day = 0; jobs.weatherOf(at).kind === 'thunderstorm' && day < 32; day++) at += GAME_DAY_S * 1000;
  run.app.nowMs = () => at;
  const shared = 'nxzdev_' + randomUUID();
  for (const name of ['leader','same','other','revoked','offline','early','delayed','failure']) {
    const raw = ['leader','same'].includes(name) ? shared : 'nxzdev_' + randomUUID();
    const auth = await guest(run, 'Khach', {deviceId:raw});
    people[name] = {raw, key:hash(raw), auth};
    await run.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',
      [SPAWNS[0].x, SPAWNS[0].z, auth.account.id]);
    for (const job of ['boc_xep','lai_cau','huong_dan','chup_anh']) {
      await run.app.db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,800,6)', [auth.account.id,job]);
    }
  }
  const party = await run.app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [people.leader.auth.account.id]);
  for (const person of [people.leader,people.same,people.other]) {
    await run.app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [person.auth.account.id,party.id]);
  }
  await run.app.db.query('UPDATE refresh_tokens SET revoked_at=now() WHERE account_id=$1', [people.revoked.auth.account.id]);
  originalOne = run.app.db.one;
  run.app.db.one = async (sql, params) => {
    if (deviceRead(sql)) {
      const id = params[0], control = controls.get(id);
      reads.set(id, (reads.get(id) ?? 0) + 1);
      control?.entered?.resolve();
      if (control?.hold) await control.hold.promise;
      if (control?.fail) throw new Error('nxzdev_test_lookup_failure');
    }
    return originalOne(sql, params);
  };
  originalOpen = Client.open;
  Client.open = async (...args) => {
    const client = await originalOpen(...args);
    clients.add(client);
    client.ws.on('message', bytes => frames.push({op:bytes[0], bytes:Buffer.from(bytes)}));
    return client;
  };
}, {timeout:90000});

after(async () => {
  for (const control of controls.values()) control.hold?.resolve();
  if (originalOpen) Client.open = originalOpen;
  for (const client of clients) await client.terminate();
  if (run) {
    await run.app.stop();
    for (const frame of frames) privateBytes(frame.bytes);
    privateBytes(Buffer.from(logs.join('')));
  }
});

test('NXZDEV real join device identity, mixed routes, lifecycle and privacy', {timeout:120000}, async t => {
  const first = await connected(people.leader);
  const key = await keyOf(people.leader);
  // Keep this first: the exact same file must fail on base for the missing
  // session.deviceId, without depending on a new module or a timeout.
  assert.ok(live(people.leader).deviceId === people.leader.key, 'real join must assign session.deviceId from the refresh-token device');
  assert.ok(key === people.leader.key, 'mixed authority returns the independently computed key');
  assert.match(key, /^[0-9a-f]{64}$/);
  assert.equal(count(people.leader), 1);

  await t.test('same-device guests without a second identity row share a key; other devices differ', async () => {
    for (const person of [people.same,people.other]) await connected(person);
    assert.ok(await keyOf(people.same) === key);
    assert.ok(await keyOf(people.other) !== key);
    assert.ok(live(people.other).deviceId === people.other.key);
    assert.equal((await run.app.db.one("SELECT count(*)::int n FROM identities WHERE provider='device' AND account_id=$1", [people.same.auth.account.id])).n, 0);
    assert.equal(count(people.same), 1); assert.equal(count(people.other), 1);
  });

  await t.test('takeover and real RESUME retain the Session and perform no extra read', async () => {
    const session = live(people.leader), second = await connected(people.leader);
    await first.c.closedP;
    assert.strictEqual(live(people.leader), session);
    assert.ok(await keyOf(people.leader) === key);
    await second.c.terminate();
    await until(() => session.state === 'limbo');
    const resumed = await Client.open(run.ws + '/play');
    resumed.hello('', second.welcome.resumeToken);
    await resumed.op(S2C.WELCOME);
    assert.equal((await resumed.op(S2C.SYSTEM)).code, SYS.RESUMED);
    await resumed.op(S2C.SNAPSHOT);
    assert.strictEqual(live(people.leader), session);
    assert.ok(await keyOf(people.leader) === key);
    assert.equal(count(people.leader), 1);
  });

  await t.test('real port create/join commits the existing second hash for shared and distinct devices', async () => {
    const prefix = '/v1/jobs4/port/';
    let state = await route(people.leader, prefix + 'create', {role:'ra_hieu', reqId:'nxzdev:create'});
    for (const [name,role] of [['same','chang_buoc'],['other','lai_cau']]) {
      state = await route(people[name], prefix + 'join', {shiftId:state.shiftId, revision:state.revision, role, reqId:'nxzdev:join:' + name});
    }
    const rows = (await run.app.db.query('SELECT account_id,device_key FROM v2_jobs4_mixed_member WHERE shift_id=$1', [state.shiftId])).rows;
    assert.equal(rows.length, 3);
    for (const person of [people.leader,people.same,people.other]) {
      assert.ok(rows.find(row => row.account_id === person.auth.account.id)?.device_key === hash(person.key), 'port persists the second hash');
      assert.equal(count(person), 1);
    }
    assert.ok(rows.find(row => row.account_id === people.leader.auth.account.id).device_key === rows.find(row => row.account_id === people.same.auth.account.id).device_key);
    assert.ok(rows.find(row => row.account_id === people.leader.auth.account.id).device_key !== rows.find(row => row.account_id === people.other.auth.account.id).device_key);
    state = await route(people.leader, prefix + 'start', {shiftId:state.shiftId, revision:state.revision, reqId:'nxzdev:start'});
    assert.equal(state.members.filter(member => member.npc).length, 1);
    assert.equal(await jobs.mixed.authority.deviceIdOf(state.members.find(member => member.npc).accountId), null);
    // A real member's withdrawal hands its role to an NPC. Its public member
    // has no device identity even though its live Session still has its key.
    state = await route(people.same, prefix + 'leave', {shiftId:state.shiftId, revision:state.revision, reqId:'nxzdev:leave'});
    const takenOver = state.members.find(member => member.role === 'chang_buoc');
    assert.equal(takenOver.npc, true);
    assert.equal(takenOver.accountId, null);
    assert.equal(await jobs.mixed.authority.deviceIdOf(takenOver.accountId), null);
    assert.equal(takenOver.deviceId ?? null, null);
    assert.equal(takenOver.deviceKey ?? null, null);
    const stored = await run.app.db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [state.shiftId]);
    assert.equal(stored.state.members.find(member => member.accountId === people.same.auth.account.id).takenOver, true);
    await route(people.leader, prefix + 'cancel', {shiftId:state.shiftId, revision:state.revision, reqId:'nxzdev:cancel'});
  });

  await t.test('real tour create/join also commits only the existing second hash', async () => {
    const prefix = '/v1/jobs4/service/tour/';
    let state = await route(people.leader, prefix + 'create', {role:'huong_dan', reqId:'nxzdev:tour:create'});
    state = await route(people.other, prefix + 'join', {shiftId:state.shiftId, revision:state.revision, role:'tho_anh', reqId:'nxzdev:tour:join'});
    const rows = (await run.app.db.query('SELECT account_id,device_key FROM v2_jobs4_mixed_member WHERE shift_id=$1', [state.shiftId])).rows;
    assert.equal(rows.length, 2);
    for (const person of [people.leader,people.other]) assert.ok(rows.find(row => row.account_id === person.auth.account.id)?.device_key === hash(person.key));
    assert.ok(rows[0].device_key !== rows[1].device_key);
    await route(people.leader, prefix + 'cancel', {shiftId:state.shiftId, revision:state.revision, reqId:'nxzdev:tour:cancel'});
  });

  await t.test('offline, NPC and revoked-only identities fail closed', async () => {
    assert.equal(await keyOf(people.offline), null);
    assert.equal(await jobs.mixed.authority.deviceIdOf('npc:nxzdev'), null);
    assert.equal(count(people.offline), 0);
    await connected(people.revoked);
    assert.equal(await keyOf(people.revoked), null);
    assert.strictEqual(live(people.revoked).deviceId, null);
    assert.equal(count(people.revoked), 1);
  });

  await t.test('R4 ordinary group authority remains an explicitly measured follow-up gap', async () => {
    const plugin = jobs.plugins.find(plugin => plugin.id === 'banh_mi_que');
    const response = await post(run, '/v1/jobs4/group/create', {jobId:plugin.id, role:plugin.roles[0], reqId:731},
      {authorization:'Bearer ' + people.leader.auth.accessToken});
    assert.equal(response.status, 200, 'ordinary group creation with the production authority');
    const row = await run.app.db.one('SELECT device_key FROM v2_jobs4_group_member WHERE group_id=$1 AND account_id=$2',
      [response.body.groupId, people.leader.auth.account.id]);
    assert.ok(row, 'R4 committed member exists');
    assert.strictEqual(row.device_key, null, 'api/jobs4.js has no deviceIdOf yet');
    assert.ok(await keyOf(people.leader) === people.leader.key);
  });

  await t.test('a pre-READY reader starts once; concurrent readers wait for the join lookup', async () => {
    const early = await connected(people.early, false);
    assert.equal(live(people.early).ready, false);
    assert.equal(count(people.early), 0);
    assert.ok(await keyOf(people.early) === people.early.key);
    early.c.ready(); await early.c.op(S2C.SNAPSHOT);
    assert.equal(count(people.early), 1);
    const control = {entered:deferred(), hold:deferred()};
    controls.set(people.delayed.auth.account.id, control);
    const delayed = await connected(people.delayed);
    await control.entered.promise;
    assert.strictEqual(live(people.delayed).deviceId, undefined);
    let settled = 0;
    const pending = [keyOf(people.delayed),keyOf(people.delayed)].map(p => p.then(value => { settled++; return value; }));
    await sleep(25); assert.equal(settled, 0); assert.equal(count(people.delayed), 1);
    // Re-announcing the same real Session cannot start another query.
    run.app.bus.emit('player:join', {session:live(people.delayed)});
    assert.equal(count(people.delayed), 1);
    control.hold.resolve();
    for (const value of await Promise.all(pending)) assert.ok(value === people.delayed.key);
    assert.ok(live(people.delayed).deviceId === people.delayed.key);
    await delayed.c.terminate();
  });

  await t.test('a full leave rereads; a replaced Session cannot satisfy an old pending reader', async () => {
    const person = people.delayed, previous = live(person);
    await until(() => previous.state === 'limbo');
    previous.limboUntil = 0; sessions.sweep(0);
    assert.equal(await keyOf(person), null);
    const control = {entered:deferred(), hold:deferred()};
    controls.set(person.auth.account.id, control);
    const player = await connected(person);
    await control.entered.promise;
    const replacement = live(person), pending = keyOf(person);
    assert.notStrictEqual(replacement, previous);
    await player.c.terminate(); await until(() => replacement.state === 'limbo');
    replacement.limboUntil = 0; sessions.sweep(0);
    control.hold.resolve();
    assert.equal(await pending, null);
    assert.equal(count(person), 2);
    controls.delete(person.auth.account.id);
    await connected(person);
    assert.ok(await keyOf(person) === person.key);
    assert.equal(count(person), 3);
  });

  await t.test('a DB rejection becomes a stable null with a code-only warning', async () => {
    controls.set(people.failure.auth.account.id, {fail:true});
    await connected(people.failure);
    assert.equal(await keyOf(people.failure), null);
    assert.strictEqual(live(people.failure).deviceId, null);
    run.app.bus.emit('player:join', {session:live(people.failure)});
    assert.equal(await keyOf(people.failure), null);
    assert.equal(count(people.failure), 1);
    assert.ok(logs.some(line => line.includes('i1_device_key_read_failed')));
    assert.ok(!logs.some(line => line.includes('nxzdev_test_lookup_failure') || line.includes('bus handler rejected')));
  });

  await t.test('single-statement reader matches latest non-revoked shop semantics, including no token', async () => {
    const {readDeviceKey} = await import('../src/game/v2/integration/device_key.js');
    const id = people.offline.auth.account.id;
    assert.ok(await readDeviceKey(run.app.db, id) === people.offline.key);
    assert.equal(count(people.offline), 1);
    const fresh = 'nxzdev_' + randomUUID();
    await run.app.db.query(`INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at,created_at)
      SELECT account_id,$2,$3,expires_at,created_at+interval '1 hour' FROM refresh_tokens WHERE account_id=$1 LIMIT 1`, [id, Buffer.from(randomUUID()),fresh]);
    assert.ok(await readDeviceKey(run.app.db, id) === hash(fresh));
    await run.app.db.query('UPDATE refresh_tokens SET revoked_at=now() WHERE account_id=$1 AND device_id=$2', [id,fresh]);
    assert.ok(await readDeviceKey(run.app.db, id) === people.offline.key);
    assert.equal(await readDeviceKey(run.app.db, randomUUID()), null);
  });

  await t.test('WELCOME/SNAPSHOT, HTTP, admin, metrics and captured server log bytes stay private', async () => {
    assert.ok(frames.some(frame => frame.op === S2C.WELCOME));
    assert.ok(frames.some(frame => frame.op === S2C.SNAPSHOT));
    for (const frame of frames) privateBytes(frame.bytes);
    for (const [url,headers] of [[run.game + '/healthz',{}], [run.admin + '/admin/api/live',{authorization:'Bearer ' + adminFixture}], [run.admin + '/metrics',{}]]) {
      const response = await fetch(url, {headers});
      assert.equal(response.status, 200);
      privateBytes(Buffer.from(await response.text()));
    }
    assert.ok(logs.length > 0, 'real server logger captured');
    privateBytes(Buffer.from(logs.join('')));
  });
});

test('NXZDEV composition primes already-active real Sessions and removes its join listener on stop', {timeout:60000}, async t => {
  const late = await bootTestServer({}, {config:{...testConfig({INVITE_REQUIRED:'false'}), v2:{enabled:false}}});
  t.after(() => late.app.stop());
  const raw = 'nxzdev_' + randomUUID(), auth = await guest(late, 'Khach', {deviceId:raw});
  const player = await connectPlayer(late, 'Khach', {auth});
  await player.c.op(S2C.SNAPSHOT);
  const session = late.app.get('sessions').byAccount.get(auth.account.id);
  assert.strictEqual(session.deviceId, undefined);
  let statements = 0, removed = 0;
  const one = late.app.db.one, on = late.app.bus.on;
  late.app.db.one = (...args) => { if (deviceRead(args[0])) statements++; return one(...args); };
  late.app.bus.on = (event, fn) => {
    const off = on(event, fn);
    return event === 'player:join' ? () => { removed++; off(); } : off;
  };
  const composition = await createI1JobComposition(late.app);
  assert.ok(await composition.mixed.authority.deviceIdOf(auth.account.id) === hash(raw));
  assert.ok(session.deviceId === hash(raw)); assert.equal(statements, 1);
  late.app.bus.emit('player:join', {session});
  assert.equal(statements, 1);
  await late.app.stop();
  assert.equal(removed, 1);
});
