import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createAlerts } from '../src/alerts.js';
import * as journal from '../src/alert-journal.js';
import { createOperationalCollector } from '../src/operational-alerts.js';
import { bootTestServer } from './helpers/client.mjs';
import { guest, post } from './core_util.mjs';

test('SESS1 deletion event, 56 collector samples and restart record each pending request only once', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sess1-alerts-'));
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(async () => { await db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  await migrate(db);
  const config = { env: 'test', dataDir: dir, alertJournal: { durableSpool: true } }, logs = [];
  const log = { info(_message, data) { logs.push(data?.kind); }, warn() {} };
  let alerts = createAlerts({ db, config, log, external: false });
  const app = { db, config, metrics: { snapshot: () => ({}) }, has: () => false, get: () => alerts };
  const collector = () => createOperationalCollector(app, { disk: async () => ({ bavail: 100, bsize: 1024 ** 3, blocks: 200 }) });
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const row = await db.one('INSERT INTO deletion_requests(account_id) VALUES($1) RETURNING id', [account]);
  const eventId = crypto.createHash('md5').update('delete_request:' + row.id).digest('hex').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
  if (journal.deletionAlertId) assert.equal(journal.deletionAlertId(row.id), eventId);
  await alerts.send('delete_request', '', { eventId });
  const first = collector();
  for (let i = 0; i < 56; i++) await first.sample();
  alerts = createAlerts({ db, config, log, external: false });
  await alerts.ready(); await collector().sample();
  await alerts.send('delete_request', '', { eventId });
  assert.equal((await db.one("SELECT sum(repeat_count)::int AS n FROM admin_alerts WHERE kind='delete_request'")).n, 1);
  assert.equal(logs.filter(kind => kind === 'delete_request').length, 1, 'no duplicate saved-to-journal log');
  // A new pending request whose route alert was lost is recovered by the collector.
  const second = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query('INSERT INTO deletion_requests(account_id) VALUES($1)', [second]);
  await collector().sample(); await collector().sample();
  assert.equal((await db.one("SELECT sum(repeat_count)::int AS n FROM admin_alerts WHERE kind='delete_request'")).n, 2);
  // Duplicate spool events stay idempotent across another import/restart.
  await alerts.ready();
  assert.equal((await db.one('SELECT count(*)::int AS n FROM admin_alert_sources')).n, 2);
});

test('SESS1 real HTTP deletion route and collector share the same durable event', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sess1-http-'));
  const server = await bootTestServer({ INVITE_REQUIRED: 'false', DATA_DIR: dir });
  t.after(async () => { await server.app.stop('SESS1 test complete'); fs.rmSync(dir, { recursive: true, force: true }); });
  const account = await guest(server, 'Binh');
  const response = await post(server, '/v1/account/delete-request', { accessToken: account.accessToken });
  assert.equal(response.status, 200);
  await server.app.get('alerts').ready();
  const collector = createOperationalCollector(server.app, { disk: async () => ({ bavail: 100, bsize: 1024 ** 3, blocks: 200 }) });
  await collector.sample(); await collector.sample();
  assert.equal((await server.app.db.one("SELECT sum(repeat_count)::int AS n FROM admin_alerts WHERE kind='delete_request'")).n, 1);
});
