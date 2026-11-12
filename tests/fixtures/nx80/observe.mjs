// This preload observes the real consumers; it never supplies an admission result.
import { register } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
register('./observe-loader.mjs', import.meta.url);
if (process.env.NX80_TRACE) {
  const record = (event, extra = {}) => fs.appendFileSync(process.env.NX80_TRACE, JSON.stringify({ event, pid: process.pid, ppid: process.ppid, at: Date.now(), monotonicMs: performance.now(), ...extra }) + '\n');
  record('process-start', { argv: process.argv, execArgv: process.execArgv, testDbUrlAbsent: !process.env.TEST_DB_URL, tmpdir: os.tmpdir() });
  process.on('beforeExit', code => record('process-before-exit', { code }));
  process.on('exit', code => record('process-exit', { code }));
}
