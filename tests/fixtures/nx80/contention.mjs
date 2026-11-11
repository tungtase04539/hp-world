// One small, owned DB/listener at a ready barrier; no gameplay substitute.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createDb } from '../../../server/src/db/db.js';
import { deadline } from './runner.mjs';
const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
const listener = http.createServer((_req, res) => { res.end('ready'); });
const sockets = new Set();
listener.on('connection', socket => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); });
let stop;
async function shutdown(reason) {
  if (stop) return stop;
  stop = (async () => {
    if (listener.listening) {
      listener.closeAllConnections();
      await deadline(new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve())), 'small fixture listener close', 3000);
    }
    await deadline(db.close(), 'small fixture DB close', 5000);
    process.send?.({ event: 'stopped', reason, sockets: sockets.size, port: address?.port });
    process.disconnect?.();
  })();
  return stop;
}
let address;
try {
  const identity = randomUUID();
  await db.exec('CREATE TEMP TABLE nx80_contention (id text, value text)');
  await db.query('INSERT INTO nx80_contention VALUES ($1,$2)', [identity, 'x'.repeat(65536)]);
  const actual = await db.one('SELECT id,current_database() AS database,pg_backend_pid() AS backend FROM nx80_contention');
  await deadline(new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => { listener.removeListener('error', reject); resolve(); });
  }), 'small fixture ready', 3000);
  address = listener.address();
  process.send?.({ event: 'ready', pid: process.pid, actualPort: address.port, db: { driver: db.driver, directory: 'memory', ...actual }, at: Date.now() });
  const held = new Promise(resolve => {
    process.once('message', message => { if (message?.event !== 'release') throw new Error('Unexpected barrier message'); resolve('release'); });
    process.once('SIGTERM', () => resolve('SIGTERM'));
    process.once('disconnect', () => resolve('disconnect'));
  });
  const reason = await deadline(held, 'small fixture barrier', 230000);
  if (reason !== 'release') process.exitCode = 1;
  await shutdown(reason);
} catch (error) {
  process.exitCode = 1;
  console.error(error);
  await shutdown('error');
}
