// Delegate to unchanged helpers and retain actual sockets, SQL and stop promises.
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import * as core from '../../../server/test/core_util.mjs';
import { getJson } from '../../../server/test/helpers/client.mjs';
import { S2C } from '../../../js/shared/protocol.js';
import { deadline } from './runner.mjs';
export * from '../../../server/test/core_util.mjs';
const clients = new Set();
const emit = (event, extra = {}) => fs.appendFileSync(process.env.NX80_TRACE, JSON.stringify({ event, pid: process.pid, at: Date.now(), monotonicMs: performance.now(), ...extra }) + '\n');
const open = core.Client.open;
core.Client.open = async function (...args) {
  const client = await open.apply(this, args);
  clients.add(client);
  emit('client-open', { index: clients.size, localPort: client.ws._socket?.localPort, remotePort: client.ws._socket?.remotePort });
  client.closedP.then(closed => emit('client-closed', { index: [...clients].indexOf(client) + 1, ...closed }));
  return client;
};
const op = core.Client.prototype.op;
let interrupted = false;
core.Client.prototype.op = async function (...args) {
  const result = await op.apply(this, args);
  if (!interrupted && process.env.NX80_INTERRUPT === 'client-world' && args[0] === S2C.WORLD) {
    interrupted = true;
    emit('interrupted-client-world');
    throw new Error('NX80_SETUP_INTERRUPTED_client-world');
  }
  return result;
};
export async function bootCore(...args) {
  if (process.env.TEST_DB_URL) throw new Error('NX80 requires a disposable memory database');
  emit('boot-start');
  const server = await core.bootCore(...args);
  const { app } = server;
  try {
    const counts = await app.db.one('SELECT (SELECT count(*)::int FROM accounts) AS accounts, (SELECT count(*)::int FROM game.clubs) AS clubs');
    const previousIdentity = await app.db.one("SELECT to_regclass('pg_temp.nx80_identity') AS identity");
    await app.db.exec('CREATE TEMP TABLE nx80_identity (id text NOT NULL)');
    await app.db.query('INSERT INTO nx80_identity VALUES ($1)', [randomUUID()]);
    const dbIdentity = await app.db.one('SELECT id, current_database() AS database, current_schema() AS schema, pg_backend_pid() AS backend FROM nx80_identity');
    const health = await getJson(server.game + '/healthz');
    emit('boot-ready', { ports: app.ports, driver: app.db.driver, directory: server.config.db.pgliteDir, dbIdentity, previousIdentity, counts, queue: app.get('queue').stats(), health: health.status, transport: app.ws.kind, clocks: { wall: Date.now(), monotonicEpoch: performance.timeOrigin + performance.now() } });
    if (process.env.NX80_NEGATIVE === 'resource-kill') {
      const descendant = spawn(process.execPath, ['tests/fixtures/nx80/negative-child.mjs'], { env: { ...process.env, NX80_NEGATIVE: 'owned-survivor' }, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
      try {
        await deadline(new Promise((resolve, reject) => { descendant.once('message', resolve); descendant.once('error', reject); }), 'kill control descendant readiness', 3000);
        emit('kill-ready', { descendant: descendant.pid });
        fs.writeSync(1, '# NX80_RESOURCE_KILL after real queue fixture readiness\n');
        process.kill(process.pid, 'SIGKILL');
      } catch (error) {
        descendant.kill('SIGKILL');
        throw error;
      }
    }
    const query = app.db.query;
    app.db.query = async function (sql, params) {
      const result = await query.call(this, sql, params);
      if (!interrupted && process.env.NX80_INTERRUPT === 'lease-insert' && sql.startsWith('INSERT INTO game.clubs')) {
        interrupted = true;
        emit('interrupted-lease-insert', { leaseUntil: +params[4], clubs: (await app.db.one('SELECT count(*)::int AS n FROM game.clubs')).n });
        throw new Error('NX80_SETUP_INTERRUPTED_lease-insert');
      }
      return result;
    };
    const stop = app.stop;
    app.stop = function (...stopArgs) {
      emit('stop-start', { clients: [...clients].map(c => ({ readyState: c.ws.readyState, closed: c.closed })), connections: app.ws.connections, timers: app.timers.count });
      const stopping = stop.apply(this, stopArgs);
      return stopping.then(value => {
        emit('stop-complete', { clients: [...clients].map(c => ({ readyState: c.ws.readyState, closed: c.closed })), connections: app.ws.connections, timers: app.timers.count, sessionsStopped: app.get('sessions').stopped });
        return value;
      });
    };
    return server;
  } catch (error) {
    try { await app.stop(); } catch (cleanup) { throw new AggregateError([error, cleanup], 'observer setup cleanup failed'); }
    throw error;
  }
}
