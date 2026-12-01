import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createAlerts } from '../src/alerts.js';
import { ALERT_CATALOG, alertDefinition } from '../src/alert-catalog.js';
import { opsEvent, appendOpsEvent, readOpsEvents } from '../src/ops-journal.js';
import { createOutageRecorder, checkHostHealth } from '../ops/alert-watchdog.mjs';
import { createOperationalCollector } from '../src/operational-alerts.js';
import { bootTestServer } from './helpers/client.mjs';
import { rawRequest } from './helpers/safety.mjs';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hp-alert-admin-'));
const cfg = dir => ({ env: 'test', dataDir: dir, secrets: {}, extra: {} });
const log = { info() {}, warn() {} };

test('F-ALERTADMIN: journal, collector, watchdog and protected HTTP regressions', async t => {
  const dir = temp(), dbPath = path.join(dir, 'db');
  let db = await createDb({ driver: 'pglite', pgliteDir: dbPath });
  await migrate(db);
  const c = cfg(dir);
  let clock = Date.parse('2026-10-27T03:00:00Z');
  let a = createAlerts({ config: c, db, log, now: () => clock });
  try {
    await t.test('each operational category is durable, private, and spam folds even with changing player text', async () => {
      for (const kind of Object.keys(ALERT_CATALOG)) {
        await a.send(kind, 'Player Alice private-address@example.test https://secret.invalid/token 0901234567');
        await a.send(kind, 'Player Bob second detail');
      }
      const out = await a.list();
      assert.equal(out.rows.length, Object.keys(ALERT_CATALOG).length);
      assert.ok(out.rows.every(r => r.repeatCount === 2 && r.status === 'open' && r.suggestion));
      assert.doesNotMatch(JSON.stringify(out), /Alice|Bob|secret|0901234567|example\.test/);
      assert.equal(out.counts.critical, Object.values(ALERT_CATALOG).filter(x => x[0] === 'critical').length);
      assert.deepEqual(alertDefinition('constructor'), ALERT_CATALOG.ops);
      assert.deepEqual(alertDefinition('__proto__'), ALERT_CATALOG.ops);
    });
    await t.test('status/note/actor/time survive a DB/process restart; recurrence reopens resolved alerts', async () => {
      const row = (await a.list()).rows.find(x => x.kind === 'backup');
      let out = await a.update(row.id, 'acknowledged', 'Đã kiểm tra', 'owner');
      assert.equal(out.status, 'acknowledged'); assert.equal(out.acknowledgedBy, 'owner'); assert.ok(out.acknowledgedAt);
      out = await a.update(row.id, 'resolved', 'Đã sửa sao lưu', 'token');
      assert.equal(out.resolvedBy, 'token'); assert.ok(out.resolvedAt);
      const audit = await db.one("SELECT * FROM admin_audit WHERE action='alert_resolved' AND target=$1", [String(row.id)]);
      assert.equal(audit.detail.note, 'Đã sửa sao lưu');
      await db.close();
      db = await createDb({ driver: 'pglite', pgliteDir: dbPath });
      a = createAlerts({ config: c, db, log, now: () => clock });
      const restored = (await a.list({ status: 'resolved' })).rows.find(x => x.id === row.id);
      assert.equal(restored.note, 'Đã sửa sao lưu'); assert.equal(restored.resolvedBy, 'token');
      await a.send('backup', 'retry');
      const repeated = (await a.list()).rows.find(x => x.id === row.id);
      assert.equal(repeated.status, 'open'); assert.equal(repeated.repeatCount, 3); assert.equal(repeated.resolvedAt, null);
      const brokenAudit = { ...db, tx: work => db.tx(q => work({ ...q, query: (sql, args) => {
        if (sql.startsWith('INSERT INTO admin_audit')) throw new Error('synthetic audit failure');
        return q.query(sql, args);
      } })) };
      const atomic = createAlerts({ config: c, db: brokenAudit, log });
      await assert.rejects(atomic.update(row.id, 'resolved', 'must roll back', 'owner'));
      assert.equal((await db.one('SELECT status FROM admin_alerts WHERE id=$1', [row.id])).status, 'open');
    });
    await t.test('more than 50 events remain accessible by date and pagination after restart', async () => {
      for (let i = 0; i < 55; i++) { clock += 3600_000; await a.send('capacity', 'varying'); }
      const first = await a.list({ limit: 50 }); assert.equal(first.rows.length, 50); assert.ok(first.nextBefore);
      const next = await a.list({ before: first.nextBefore, limit: 100 }); assert.ok(next.rows.some(x => x.kind === 'backup'));
      const filtered = await a.list({ severity: 'critical', from: '2026-10-27T02:00:00Z', to: '2026-10-27T04:00:00Z' });
      assert.ok(filtered.rows.length); assert.ok(filtered.rows.every(x => x.severity === 'critical'));
    });
    await t.test('watchdog restart preserves separate health/tunnel outage intervals; import and ack never repeat', async () => {
      const file = path.join(dir, 'events.jsonl');
      let when = Date.parse('2026-10-27T03:00:00Z');
      let recorder = createOutageRecorder(file, { now: () => when });
      recorder.observe('health', false); recorder.observe('tunnel', false);
      when += 120000; recorder = createOutageRecorder(file, { now: () => when });
      recorder.observe('health', true); recorder.observe('tunnel', true);
      fs.appendFileSync(file, '{truncated\n');
      const journal = createAlerts({ config: { ...c, extra: { OPS_ALERT_LOG: file } }, db, log });
      const out = await journal.list();
      const recovered = out.rows.find(x => x.kind === 'health_recovered');
      assert.equal(new Date(recovered.outageTo) - new Date(recovered.outageFrom), 120000);
      assert.equal(new Date(out.rows.find(x => x.kind === 'health_down').outageTo).toISOString(), new Date(recovered.outageTo).toISOString());
      assert.ok(out.rows.find(x => x.kind === 'tunnel_recovered'));
      await journal.update(recovered.id, 'resolved', 'Đã kiểm tra', 'owner');
      const again = createAlerts({ config: { ...c, extra: { OPS_ALERT_LOG: file } }, db, log });
      const second = (await again.list()).rows.find(x => x.id === recovered.id);
      assert.equal(second.repeatCount, 1); assert.equal(second.status, 'resolved');
      assert.equal(readOpsEvents(file).length, 4);
      // Simulate a crash after recovery state was fsynced but before it was appended/cleared.
      const pending = opsEvent('health_down', { at: when, from: when });
      pending.recovery = opsEvent('health_recovered', { at: when + 60000, from: when, to: when + 60000 });
      fs.writeFileSync(file + '.state.json', JSON.stringify({ health: pending }));
      when += 120000;
      recorder = createOutageRecorder(file, { now: () => when }); recorder.observe('health', false);
      const saved = JSON.parse(fs.readFileSync(file + '.state.json', 'utf8'));
      assert.notEqual(saved.health.id, pending.id, 'a new outage must not reuse the recovered interval');
      assert.ok(readOpsEvents(file).some(x => x.id === pending.recovery.id));
    });
    await t.test('DB failure writes a durable private spool, replay imports exactly once after recovery', async () => {
      const before = (await a.list()).rows.filter(x => x.kind === 'db').reduce((n, x) => n + x.repeatCount, 0);
      let failed = true;
      const unavailable = { ...db, tx: work => failed ? Promise.reject(new Error('synthetic DB outage')) : db.tx(work) };
      const config = { ...c, extra: { ALERT_DURABLE_SPOOL: 'true' } };
      const al = createAlerts({ config, db: unavailable, log });
      await al.send('db', 'PII Alice 0901234567 secret');
      const file = path.join(dir, 'alert-spool.jsonl');
      assert.ok(fs.existsSync(file)); assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /PII|Alice|0901234567|secret/);
      failed = false;
      const replay = createAlerts({ config, db: unavailable, log });
      const first = (await replay.list()).rows.filter(x => x.kind === 'db').reduce((n, x) => n + x.repeatCount, 0);
      const second = (await replay.list()).rows.filter(x => x.kind === 'db').reduce((n, x) => n + x.repeatCount, 0);
      assert.equal(first, before + 1);
      assert.equal(first, second);
    });
    await t.test('rotated host journals remain readable and recover after a partial line', () => {
      const file = path.join(dir, 'rotate.jsonl');
      appendOpsEvent(file, opsEvent('backup'));
      fs.appendFileSync(file, ' '.repeat(1024 * 1024));
      appendOpsEvent(file, opsEvent('disk'));
      assert.equal(readOpsEvents(file).length, 2); assert.ok(fs.existsSync(file + '.1'));
      fs.appendFileSync(file, '{partial');
      appendOpsEvent(file, opsEvent('errors'));
      assert.equal(readOpsEvents(file).length, 3, 'next append survives an incomplete trailing record');
    });
    await t.test('real collector SQL reads actual outbox/reports/deletions schema and all probe types emit', async () => {
      const sent = [], services = new Map([['alerts', { send: async kind => sent.push(kind), ready: async () => {} }], ['queue', { stats: () => ({ load: 8, reserved: 0, capacity: 10, queued: 30 }) }]]);
      const app = { db, config: c, metrics: { snapshot: () => ({ sim_tick_ms: { p99: 100 }, http_game_errors_total: { _: 15 } }) }, has: n => services.has(n), get: n => services.get(n) };
      const actual = createOperationalCollector(app, { disk: async () => ({ bavail: 1000, bsize: 1024 ** 3, blocks: 2000 }) });
      await actual.sample(); assert.ok(!sent.includes('db'), 'real SQL must succeed');
      const injected = createOperationalCollector({ ...app, db: { one: async () => ({ pending: 100, stale: 1, reports: 10, deletion_id: 1, storage_bytes: 10 * 1024 ** 3, database_bytes: 0 }) } }, { disk: async () => ({ bavail: 1, bsize: 1024, blocks: 100 }) }); // SESS1: unjournalled request, not a repeated backlog count.
      await injected.sample();
      for (const kind of ['db', 'safety', 'delete_request', 'storage', 'capacity', 'latency', 'errors', 'disk']) assert.ok(sent.includes(kind), kind);
      const broken = createOperationalCollector({ ...app, db: { one: async () => { throw new Error('down'); } } }, { disk: async () => { throw new Error('disk'); } });
      await broken.sample();
      sent.length = 0;
      const eventloop = createOperationalCollector({ ...app, metrics: { snapshot: () => ({ eventloop_delay_p99_ms: { _: 75 } }) } }, { disk: async () => ({ bavail: 1000, bsize: 1024 ** 3, blocks: 2000 }) });
      await eventloop.sample(); assert.ok(sent.includes('latency'));
    });
    await t.test('host checks detect stale/missing/failed backup and independent health/tunnel', async () => {
      const file = path.join(dir, 'host.jsonl'), dest = path.join(dir, 'backups'); fs.mkdirSync(dest);
      const config = { baseUrl: 'http://127.0.0.1:12280', tunnelUrl: 'https://owner.invalid', alertLog: file, backup: { destination: dest } };
      const record = createOutageRecorder(file);
      await checkHostHealth(config, record, { fetchFn: async () => ({ ok: false }) });
      let events = readOpsEvents(file);
      for (const kind of ['health_down', 'tunnel_down', 'backup']) assert.ok(events.some(x => x.kind === kind));
      fs.writeFileSync(path.join(dest, 'valid.dump.enc'), 'synthetic');
      const count = events.filter(x => x.kind === 'backup').length;
      await checkHostHealth(config, record, { fetchFn: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
      events = readOpsEvents(file); assert.equal(events.filter(x => x.kind === 'backup').length, count);
      assert.ok(events.some(x => x.kind === 'health_recovered'));
      const staleAt = new Date(Date.now() - 27 * 3600_000);
      fs.utimesSync(path.join(dest, 'valid.dump.enc'), staleAt, staleAt);
      await checkHostHealth(config, record, { fetchFn: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
      assert.equal(readOpsEvents(file).filter(x => x.kind === 'backup').length, count + 1);
      fs.writeFileSync(path.join(dest, 'last_error.txt'), 'failure');
      await checkHostHealth(config, record, { fetchFn: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
      assert.equal(readOpsEvents(file).filter(x => x.kind === 'backup').length, count + 2);
      await checkHostHealth({ ...config, tunnelUrl: '' }, record, { fetchFn: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
      assert.ok(readOpsEvents(file).some(x => x.kind === 'tunnel'));
    });
  } finally { await db.close(); fs.rmSync(dir, { recursive: true, force: true }); }

  await t.test('HTTP: all categories, filters, no auth, CSRF, note, audit and journal-only delivery', async () => {
    const d = temp(); const s = await bootTestServer({ DATA_DIR: d, TELEGRAM_BOT_TOKEN: 'synthetic-do-not-send', TELEGRAM_CHAT_ID: 'synthetic' });
    const headers = { authorization: 'Bearer ' + s.config.secrets.adminToken, 'content-type': 'application/json' };
    const api = (method, url, body, h = headers) => rawRequest(s.admin + url, { method, headers: h, body });
    try {
      assert.equal(s.app.get('alerts').enabled, false);
      for (const kind of Object.keys(ALERT_CATALOG)) await s.app.get('alerts').send(kind, 'untrusted text');
      const out = await api('GET', '/admin/api/alerts'); assert.equal(out.status, 200, out.text);
      for (const kind of Object.keys(ALERT_CATALOG)) assert.ok(out.json.rows.some(x => x.kind === kind), kind);
      const row = out.json.rows.find(x => x.kind === 'backup');
      assert.equal((await api('GET', '/admin/api/alerts', undefined, {})).status, 401);
      assert.equal((await api('POST', '/admin/api/alerts/' + row.id, { status: 'resolved' }, { 'content-type': 'application/json' })).status, 401);
      for (const query of ['severity=bad', 'from=bad', 'from=123', 'from=2026-02-31', 'status=bad', 'from=2026-11-01&to=2026-10-01', 'before=bad']) assert.equal((await api('GET', '/admin/api/alerts?' + query)).status, 400);
      const login = await api('POST', '/admin/api/login', { token: s.config.secrets.adminToken });
      const cookie = login.headers['set-cookie'][0].split(';')[0];
      const sessionHeaders = { cookie, 'content-type': 'application/json' };
      assert.equal((await api('POST', '/admin/api/alerts/' + row.id, { status: 'resolved' }, sessionHeaders)).status, 401);
      const ack = await api('POST', '/admin/api/alerts/' + row.id, { status: 'acknowledged', note: 'Đã xem 0901234567' }, { ...sessionHeaders, 'x-csrf-token': login.json.csrf });
      assert.equal(ack.status, 200, ack.text); assert.equal(ack.json.acknowledgedBy, 'owner'); assert.doesNotMatch(ack.json.note, /0901234567/);
      const audit = await s.app.db.one("SELECT * FROM admin_audit WHERE action='alert_acknowledged' AND target=$1", [String(row.id)]);
      assert.equal(audit.actor, 'owner'); assert.doesNotMatch(JSON.stringify(audit.detail), /0901234567/);
      const list = await api('GET', '/admin/api/alerts?severity=critical&status=acknowledged'); assert.ok(list.json.rows.some(x => x.id === row.id));
      assert.equal((await api('POST', '/admin/api/alerts/' + row.id, { status: 'bad' })).status, 400);
      assert.equal((await api('POST', '/admin/api/alerts/' + row.id, { status: 'resolved', note: 'x'.repeat(501) })).status, 400);
      assert.equal((await api('POST', '/admin/api/alerts/999999999', { status: 'resolved' })).status, 404);
    } finally { await s.app.stop('alert regression'); fs.rmSync(d, { recursive: true, force: true }); }
  });
});
